import { asc, desc } from "drizzle-orm";
import { Hono } from "hono";
import { TASK_STATUS_META } from "../../shared/constants/school";
import {
  ACADEMIC_MONTHS,
  computeTaskUrgency,
  formatWibDate,
  getTodayWib,
} from "../../shared/lib/wib";
import {
  academicYears,
  categories,
  events,
  eventTasks,
  formats,
  templateRequests,
  templates,
  users,
} from "../db/schema";
import { buildWhatsappUrl, ok } from "../lib/response";
import { requireRole } from "../middleware/auth";
import type { AppEnv } from "../types";

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const dashboardRoutes = new Hono<AppEnv>()
  .get("/dashboard", requireRole("coordinator", "super_admin"), async (c) => {
    const db = c.get("db");
    const academicYearId = c.req.query("academicYearId")?.trim() ?? "";
    const todayWib = getTodayWib();
    const currentMonthWib = todayWib.slice(0, 7); // YYYY-MM

    const [allYears, allTemplates, allEvents, allTasks, allUsers, allRequests, allCats] =
      await Promise.all([
        db.select().from(academicYears).orderBy(asc(academicYears.startDate)),
        db.select().from(templates),
        db.select().from(events).orderBy(asc(events.startDate)),
        db.select().from(eventTasks).orderBy(asc(eventTasks.deadlineDate)),
        db
          .select({
            id: users.id,
            name: users.name,
            email: users.email,
            role: users.role,
            whatsapp: users.whatsapp,
            isActive: users.isActive,
          })
          .from(users),
        db.select().from(templateRequests),
        db.select().from(categories),
      ]);

    const selectedYear =
      allYears.find((y) => y.id === academicYearId) ??
      allYears.find((y) => y.isActive) ??
      allYears[0];

    const yearEvents = allEvents.filter(
      (e) => !e.isArchived && (!selectedYear || e.academicYearId === selectedYear.id),
    );
    const yearEventMap = new Map(yearEvents.map((e) => [e.id, e]));
    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const catMap = new Map(allCats.map((cat) => [cat.id, cat]));

    const yearTasks = allTasks.filter(
      (t) => yearEventMap.has(t.eventId) && t.status !== "cancelled",
    );

    let doneCount = 0;
    let inProgressCount = 0;
    let inReviewCount = 0;
    let todoCount = 0;
    let overdueCount = 0;
    let thisMonthTotal = 0;
    let thisMonthDone = 0;

    const upcomingDeadlines: Array<{
      taskId: string;
      title: string;
      eventId: string;
      eventTitle: string;
      eventSlug: string;
      picId: string | null;
      picName: string;
      deadlineDate: string;
      status: string;
      effectiveStatus: string;
      urgencyLabel: string;
      urgencyTone: string;
      daysRemaining: number;
      whatsappReminderUrl: string | null;
    }> = [];

    for (const t of yearTasks) {
      const ev = yearEventMap.get(t.eventId)!;
      const urgency = computeTaskUrgency(t.deadlineDate, t.status, todayWib);
      if (t.status === "done") doneCount++;
      else if (t.status === "in_review") inReviewCount++;
      else if (t.status === "in_progress") inProgressCount++;
      else if (t.status === "todo") todoCount++;

      if (urgency.isOverdue) overdueCount++;

      if (t.deadlineDate.startsWith(currentMonthWib) || ev.startDate.startsWith(currentMonthWib)) {
        thisMonthTotal++;
        if (t.status === "done") thisMonthDone++;
      }

      if (t.status !== "done") {
        const pic = t.picUserId ? userMap.get(t.picUserId) : undefined;
        const waMsg = `Assalamu'alaikum Bapak/Ibu ${pic?.name ?? ""}, pengingat tugas desain *${t.title}* untuk kegiatan *${ev.title}* (Deadline: ${formatWibDate(t.deadlineDate, "long")} — ${urgency.urgencyLabel}).`;
        upcomingDeadlines.push({
          taskId: t.id,
          title: t.title,
          eventId: ev.id,
          eventTitle: ev.title,
          eventSlug: ev.slug,
          picId: t.picUserId,
          picName: pic?.name ?? "Belum ditugaskan",
          deadlineDate: t.deadlineDate,
          status: t.status,
          effectiveStatus: urgency.effectiveStatus,
          urgencyLabel: urgency.urgencyLabel,
          urgencyTone: urgency.urgencyTone,
          daysRemaining: urgency.daysRemaining,
          whatsappReminderUrl: buildWhatsappUrl(pic?.whatsapp, waMsg),
        });
      }
    }

    upcomingDeadlines.sort((a, b) => a.daysRemaining - b.daysRemaining);

    const eventProgress = yearEvents
      .map((ev) => {
        const tasks = yearTasks.filter((t) => t.eventId === ev.id);
        const done = tasks.filter((t) => t.status === "done").length;
        const overdue = tasks.filter(
          (t) => computeTaskUrgency(t.deadlineDate, t.status, todayWib).isOverdue,
        ).length;
        return {
          id: ev.id,
          code: ev.code,
          title: ev.title,
          slug: ev.slug,
          startDate: ev.startDate,
          categoryName: catMap.get(ev.categoryId)?.name ?? "Kegiatan",
          totalTasks: tasks.length,
          doneTasks: done,
          overdueTasks: overdue,
          progressPct: tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0,
        };
      })
      .filter((e) => e.totalTasks > 0 || e.startDate >= todayWib)
      .slice(0, 10);

    const workload = allUsers
      .filter((u) => u.isActive)
      .map((u) => {
        const assigned = yearTasks.filter((t) => t.picUserId === u.id);
        const done = assigned.filter((t) => t.status === "done").length;
        const active = assigned.filter((t) => t.status !== "done").length;
        const overdue = assigned.filter(
          (t) => computeTaskUrgency(t.deadlineDate, t.status, todayWib).isOverdue,
        ).length;
        return {
          userId: u.id,
          name: u.name,
          role: u.role,
          total: assigned.length,
          active,
          done,
          overdue,
        };
      })
      .filter((w) => w.total > 0)
      .sort((a, b) => b.active - a.active || b.overdue - a.overdue);

    const activeTemplates = allTemplates.filter((t) => t.status !== "archived");
    const pendingRequestsCount = allRequests.filter(
      (r) => r.status === "pending" || r.status === "in_progress",
    ).length;

    return ok(c, {
      todayWib,
      academicYear: selectedYear ?? null,
      stats: {
        totalTemplates: allTemplates.length,
        activeTemplates: activeTemplates.length,
        totalEvents: yearEvents.length,
        totalTasks: yearTasks.length,
        doneTasks: doneCount,
        inProgressTasks: inProgressCount,
        inReviewTasks: inReviewCount,
        todoTasks: todoCount,
        activeDesignTasks: inProgressCount + inReviewCount + todoCount,
        overdueTasks: overdueCount,
        pendingRequests: pendingRequestsCount,
      },
      monthlyProgress: {
        monthLabel: currentMonthWib,
        total: thisMonthTotal,
        done: thisMonthDone,
        pct: thisMonthTotal > 0 ? Math.round((thisMonthDone / thisMonthTotal) * 100) : 0,
      },
      upcomingDeadlines: upcomingDeadlines.slice(0, 12),
      eventProgress,
      workload,
    });
  })
  .get("/reports", requireRole("coordinator", "super_admin"), async (c) => {
    const db = c.get("db");
    const academicYearId = c.req.query("academicYearId")?.trim() ?? "";
    const todayWib = getTodayWib();

    const [allYears, allEvents, allTasks, allUsers, allCats, allFormats] = await Promise.all([
      db.select().from(academicYears).orderBy(asc(academicYears.startDate)),
      db.select().from(events).orderBy(asc(events.startDate)),
      db
        .select()
        .from(eventTasks)
        .orderBy(desc(eventTasks.completedAt), asc(eventTasks.deadlineDate)),
      db
        .select({ id: users.id, name: users.name, role: users.role, nipOrUnit: users.nipOrUnit })
        .from(users),
      db.select().from(categories),
      db.select().from(formats),
    ]);

    const selectedYear =
      allYears.find((y) => y.id === academicYearId) ??
      allYears.find((y) => y.isActive) ??
      allYears[0];

    const yearEvents = allEvents.filter(
      (e) => !e.isArchived && (!selectedYear || e.academicYearId === selectedYear.id),
    );
    const eventMap = new Map(yearEvents.map((e) => [e.id, e]));
    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const catMap = new Map(allCats.map((cat) => [cat.id, cat]));
    const fmtMap = new Map(allFormats.map((f) => [f.id, f]));

    const yearTasks = allTasks.filter((t) => eventMap.has(t.eventId) && t.status !== "cancelled");

    const monthlyBreakdown = ACADEMIC_MONTHS.map((m) => {
      const mEvents = yearEvents.filter((e) => Number(e.startDate.slice(5, 7)) === m.month);
      const mEventIds = new Set(mEvents.map((e) => e.id));
      const mTasks = yearTasks.filter((t) => mEventIds.has(t.eventId));
      const done = mTasks.filter((t) => t.status === "done").length;
      return {
        month: m.month,
        name: m.name,
        eventCount: mEvents.length,
        taskTotal: mTasks.length,
        taskDone: done,
        pct: mTasks.length > 0 ? Math.round((done / mTasks.length) * 100) : 0,
      };
    });

    const eventRecap = yearEvents.map((ev) => {
      const tasks = yearTasks.filter((t) => t.eventId === ev.id);
      const done = tasks.filter((t) => t.status === "done").length;
      const overdue = tasks.filter(
        (t) => computeTaskUrgency(t.deadlineDate, t.status, todayWib).isOverdue,
      ).length;
      return {
        id: ev.id,
        code: ev.code,
        title: ev.title,
        startDate: ev.startDate,
        endDate: ev.endDate,
        categoryName: catMap.get(ev.categoryId)?.name ?? "Kegiatan",
        picName: ev.picUserId ? (userMap.get(ev.picUserId)?.name ?? "-") : "-",
        totalTasks: tasks.length,
        doneTasks: done,
        overdueTasks: overdue,
        pct: tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0,
      };
    });

    const picRecap = allUsers
      .map((u) => {
        const assigned = yearTasks.filter((t) => t.picUserId === u.id);
        const done = assigned.filter((t) => t.status === "done").length;
        const overdue = assigned.filter(
          (t) => computeTaskUrgency(t.deadlineDate, t.status, todayWib).isOverdue,
        ).length;
        return {
          userId: u.id,
          name: u.name,
          unit: u.nipOrUnit ?? "-",
          totalTasks: assigned.length,
          doneTasks: done,
          activeTasks: assigned.length - done,
          overdueTasks: overdue,
        };
      })
      .filter((x) => x.totalTasks > 0)
      .sort((a, b) => b.totalTasks - a.totalTasks);

    const portfolio = yearTasks
      .filter((t) => t.status === "done" || t.publishedUrl || t.printStatusNotes)
      .map((t) => {
        const ev = eventMap.get(t.eventId)!;
        return {
          id: t.id,
          eventCode: ev.code,
          eventTitle: ev.title,
          taskTitle: t.title,
          formatName: t.formatId ? (fmtMap.get(t.formatId)?.name ?? "-") : "-",
          picName: t.picUserId ? (userMap.get(t.picUserId)?.name ?? "-") : "-",
          completedAt: t.completedAt,
          submissionCanvaUrl: t.submissionCanvaUrl,
          publishedUrl: t.publishedUrl,
          printStatusNotes: t.printStatusNotes,
        };
      });

    return ok(c, {
      academicYear: selectedYear ?? null,
      generatedAtWib: formatWibDate(new Date().toISOString(), "datetime"),
      monthlyBreakdown,
      eventRecap,
      picRecap,
      portfolio,
    });
  })
  .get("/reports/export.csv", requireRole("coordinator", "super_admin"), async (c) => {
    const db = c.get("db");
    const type = c.req.query("type") ?? "tasks";
    const academicYearId = c.req.query("academicYearId")?.trim() ?? "";
    const todayWib = getTodayWib();

    const [allYears, allEvents, allTasks, allUsers, allCats] = await Promise.all([
      db.select().from(academicYears),
      db.select().from(events).orderBy(asc(events.startDate)),
      db.select().from(eventTasks).orderBy(asc(eventTasks.deadlineDate)),
      db.select({ id: users.id, name: users.name, email: users.email }).from(users),
      db.select().from(categories),
    ]);

    const selectedYear =
      allYears.find((y) => y.id === academicYearId) ??
      allYears.find((y) => y.isActive) ??
      allYears[0];
    const yearEvents = allEvents.filter(
      (e) => !e.isArchived && (!selectedYear || e.academicYearId === selectedYear.id),
    );
    const eventMap = new Map(yearEvents.map((e) => [e.id, e]));
    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const catMap = new Map(allCats.map((cat) => [cat.id, cat]));

    const lines: string[] = [];

    if (type === "events") {
      lines.push(
        "Kode,Nama Kegiatan,Kategori,Tanggal Mulai,Tanggal Selesai,PIC Utama,Total Tugas,Selesai,Progres (%)",
      );
      for (const ev of yearEvents) {
        const tasks = allTasks.filter((t) => t.eventId === ev.id && t.status !== "cancelled");
        const done = tasks.filter((t) => t.status === "done").length;
        const pct = tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0;
        lines.push(
          [
            ev.code,
            ev.title,
            catMap.get(ev.categoryId)?.name ?? "",
            ev.startDate,
            ev.endDate,
            ev.picUserId ? (userMap.get(ev.picUserId)?.name ?? "") : "",
            tasks.length,
            done,
            pct,
          ]
            .map(escapeCsvCell)
            .join(","),
        );
      }
    } else {
      lines.push(
        "Kode Kegiatan,Kegiatan,Nama Tugas Desain,PIC,Deadline,Status,Link Canva PIC,Link Tayang,Catatan Cetak",
      );
      for (const t of allTasks) {
        const ev = eventMap.get(t.eventId);
        if (!ev) continue;
        const urgency = computeTaskUrgency(t.deadlineDate, t.status, todayWib);
        const statusLabel = TASK_STATUS_META[urgency.effectiveStatus]?.label ?? t.status;
        lines.push(
          [
            ev.code,
            ev.title,
            t.title,
            t.picUserId ? (userMap.get(t.picUserId)?.name ?? "") : "",
            t.deadlineDate,
            statusLabel,
            t.submissionCanvaUrl ?? "",
            t.publishedUrl ?? "",
            t.printStatusNotes ?? "",
          ]
            .map(escapeCsvCell)
            .join(","),
        );
      }
    }

    return new Response(`\uFEFF${lines.join("\n")}`, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="spensada-hub-laporan-${type}.csv"`,
      },
    });
  });
