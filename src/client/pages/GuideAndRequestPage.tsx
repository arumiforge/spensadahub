import { useMutation, useQuery } from "@tanstack/react-query";
import { PlusCircle, Send } from "lucide-react";
import { useState } from "react";
import { formatWibDate } from "../../shared/lib/wib";
import { Callout, PageHeader, SectionHeader } from "../components/ui/ConsolePrimitives";
import { RequestStatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/ToastProvider";
import { apiRequest, queryClient } from "../lib/api";
import { useAppSession } from "../lib/auth-context";
import { useRouter } from "../lib/router";

interface TemplateRequestItem {
  id: string;
  code: string;
  title: string;
  eventName: string;
  categoryName: string | null;
  formatName: string | null;
  neededByDate: string | null;
  description: string;
  status: string;
  adminNotes: string;
  fulfilledTemplateCode: string | null;
  fulfilledTemplateTitle: string | null;
  fulfilledTemplateSlug: string | null;
  createdAt: string;
}

const GUIDE_STEPS = [
  "Search for your event or design format from Overview or Template Catalog.",
  "Select the template that best matches your event type and dimension requirements.",
  "Review dimensions, orientation, and print/export guidelines.",
  "Click the primary EDIT IN CANVA button.",
  "The Canva template page will open automatically in a new browser tab or app.",
  "Make a copy of the template (Use Template / Make a Copy) before editing.",
  "Update event title, date, location, or photos as needed.",
  "Double-check school name spelling, dates, and numbering before exporting.",
  "Export or print directly from Canva, then submit the finished design URL under My Tasks if you are the PIC.",
];

export function GuideAndRequestPage() {
  const { taxonomies } = useAppSession();
  const { searchParams, navigate } = useRouter();
  const { toast } = useToast();

  const [title, setTitle] = useState(() => searchParams.get("requestTitle") ?? "");
  const [eventName, setEventName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [formatId, setFormatId] = useState("");
  const [neededByDate, setNeededByDate] = useState("");
  const [description, setDescription] = useState("");

  const { data: myRequests } = useQuery({
    queryKey: ["my-template-requests"],
    queryFn: () => apiRequest<TemplateRequestItem[]>("/api/requests?mine=1"),
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/requests", {
        method: "POST",
        body: JSON.stringify({
          title,
          eventName,
          categoryId: categoryId || null,
          formatId: formatId || null,
          neededByDate: neededByDate || null,
          description,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-template-requests"] });
      setTitle("");
      setEventName("");
      setDescription("");
      setNeededByDate("");
      toast("success", "Template request sent to the Publication Team queue.");
    },
    onError: (err: Error) => toast("error", "Failed to submit request", err.message),
  });

  const parentCats = (taxonomies?.categories ?? []).filter((c) => !c.parentId);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="DOCUMENTATION / SOP & REQUESTS"
        title="Usage Guide & Template Request"
        description="SPENSADA HUB is our central design management and discovery portal. All graphic editing continues in Canva."
      />

      {/* 9-Step SOP */}
      <section className="ds-panel space-y-4 p-5">
        <SectionHeader
          title="Official Workflow (9 Steps)"
          description="Follow this sequence to ensure master school templates remain protected."
        />

        <div className="grid gap-3 sm:grid-cols-3">
          {GUIDE_STEPS.map((step, idx) => (
            <div
              key={step}
              className="flex items-start gap-3 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] p-3.5"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#0A0A0A] font-mono text-[11px] font-semibold text-white">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <p className="text-[13px] leading-snug font-medium text-[#262626]">{step}</p>
            </div>
          ))}
        </div>

        <Callout title="Important Rule">
          Do not alter official SMP Negeri 1 Dawe identity elements (logo, proportions, tagline)
          without approval from the Publication Admin.
        </Callout>
      </section>

      {/* Submit New Template Request */}
      <section id="request" className="grid gap-6 lg:grid-cols-12">
        <div className="ds-panel p-5 lg:col-span-6">
          <div className="flex items-center gap-2 border-b border-[#EDEDED] pb-3">
            <PlusCircle className="h-4 w-4 text-[#0A0A0A]" />
            <h2 className="text-[15px] font-semibold text-[#0A0A0A]">
              Submit a New Template Request
            </h2>
          </div>
          <p className="mt-2 text-[13px] text-[#525252]">
            Need a design that is not in the catalog yet? Send a structured request to Admins so it
            enters the design team backlog cleanly.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitMutation.mutate();
            }}
            className="mt-4 space-y-3.5"
          >
            <div>
              <label className="ds-label">Template Request Title</label>
              <input
                type="text"
                required
                placeholder="Example: Grade 8 P5 Showcase Exhibition Poster"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="ds-input"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="ds-label">Event Name</label>
                <input
                  type="text"
                  placeholder="e.g., Co-Curricular Exhibition"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  className="ds-input"
                />
              </div>
              <div>
                <label className="ds-label">Needed By Date</label>
                <input
                  type="date"
                  value={neededByDate}
                  onChange={(e) => setNeededByDate(e.target.value)}
                  className="ds-input"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="ds-label">Category</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="ds-select"
                >
                  <option value="">-- Select Category --</option>
                  {parentCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="ds-label">Design Format</label>
                <select
                  value={formatId}
                  onChange={(e) => setFormatId(e.target.value)}
                  className="ds-select"
                >
                  <option value="">-- Select Format --</option>
                  {(taxonomies?.formats ?? []).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="ds-label">Content Details / Custom Size Notes</label>
              <textarea
                rows={3}
                required
                placeholder="Describe text to include, color mood, or special notes..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="ds-textarea"
              />
            </div>

            <button
              type="submit"
              disabled={submitMutation.isPending}
              className="ds-btn-primary min-h-[40px] w-full"
            >
              <Send className="h-3.5 w-3.5" />
              {submitMutation.isPending ? "Submitting..." : "Submit Request to Admin"}
            </button>
          </form>
        </div>

        <div className="ds-panel p-5 lg:col-span-6">
          <div className="border-b border-[#EDEDED] pb-3">
            <h2 className="text-[15px] font-semibold text-[#0A0A0A]">My Request History</h2>
          </div>
          <div className="mt-4 space-y-2.5">
            {!myRequests?.length ? (
              <p className="rounded border border-dashed border-[#D4D4D4] bg-[#FAFAFA] p-6 text-center text-[13px] text-[#737373]">
                No template requests submitted yet.
              </p>
            ) : (
              myRequests.map((req) => (
                <div
                  key={req.id}
                  className="space-y-1.5 rounded-md border border-[#E0E0E0] bg-[#FAFAFA] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="ds-code">{req.code}</span>
                    <RequestStatusBadge status={req.status} />
                  </div>
                  <h3 className="text-[13.5px] font-semibold text-[#0A0A0A]">{req.title}</h3>
                  <p className="text-[12.5px] text-[#525252]">{req.description}</p>
                  {req.adminNotes ? (
                    <p className="rounded border border-[#E0E0E0] bg-white px-2.5 py-1.5 text-[12px] text-[#262626]">
                      <strong className="text-[#0A0A0A]">Admin Notes:</strong> {req.adminNotes}
                    </p>
                  ) : null}
                  {req.fulfilledTemplateSlug ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/templates/${req.fulfilledTemplateSlug}`)}
                      className="text-[12px] font-semibold text-[#0A0A0A] underline"
                    >
                      Open Fulfilled Template: {req.fulfilledTemplateCode} —{" "}
                      {req.fulfilledTemplateTitle}
                    </button>
                  ) : null}
                  <p className="font-mono text-[11px] text-[#737373]">
                    Submitted {formatWibDate(req.createdAt, "short")}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
