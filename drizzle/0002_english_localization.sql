UPDATE settings
SET value_json = json_set(
  value_json,
  '$.motto', 'PRIMA — Smart, Religious, Innovative, Progressive, and Green',
  '$.address', 'Jl. Raya Kudus - Colo, Piji Wetan, Lau, Dawe, Kudus, Central Java',
  '$.instagramUrl', COALESCE(json_extract(value_json, '$.instagramUrl'), 'https://www.instagram.com/smp1dawe/'),
  '$.instagramHandle', COALESCE(json_extract(value_json, '$.instagramHandle'), '@smp1dawe'),
  '$.brandRules', json('["Always place the official SMP Negeri 1 Dawe Kudus emblem in the top corner or primary header of every design.","Never distort proportions, rotate, or recolor the official school emblem.","Always select ''Use template'' or ''Make a copy'' in Canva before editing so the master template is never overwritten.","Maintain high text contrast for comfortable legibility on both mobile screens and outdoor print media.","Tag the official Instagram account @smp1dawe and include #SpensadaPrima and #SMP1DaweKudus on social media publications."]')
)
WHERE key = 'school_brand';

UPDATE users SET nip_or_unit = 'Publication & IT Team — SMP 1 Dawe' WHERE nip_or_unit = 'Tim Publikasi & IT SMP 1 Dawe';
UPDATE users SET name = 'SPENSADA Main Admin' WHERE name = 'Admin Utama SPENSADA';

-- Parent Categories (01..15)
UPDATE categories SET name = 'Academic & Learning', slug = 'academic-learning', description = 'Class schedules, exams, assessments, literacy, numeracy, and educational seminars.' WHERE parent_id IS NULL AND code_num = '01';
UPDATE categories SET name = 'School Events', slug = 'school-events', description = 'Student orientation (MPLS), staff meetings, guest visits, annual events, and school anniversary.' WHERE parent_id IS NULL AND code_num = '02';
UPDATE categories SET name = 'Achievements & Competitions', slug = 'achievements-competitions', description = 'Student and teacher achievement spotlights, olympiads, contests, and awards.' WHERE parent_id IS NULL AND code_num = '03';
UPDATE categories SET name = 'Arts & Culture', slug = 'arts-culture', description = 'Art performances, dance, karawitan, batik, Javanese heritage, and student showcases.' WHERE parent_id IS NULL AND code_num = '04';
UPDATE categories SET name = 'Sports & Health', slug = 'sports-health', description = 'Class meetings, POPDA tournaments, gymnastics, healthy walks, school clinic (UKS), and student wellness.' WHERE parent_id IS NULL AND code_num = '05';
UPDATE categories SET name = 'Religious Affairs', slug = 'religious-affairs', description = 'Ramadan programs, Eid al-Fitr, Eid al-Adha, Isra Mi''raj, Mawlid, and Halal Bihalal gatherings.' WHERE parent_id IS NULL AND code_num = '06';
UPDATE categories SET name = 'National Days', slug = 'national-days', description = 'Independence Day, National Education Day, Teachers'' Day, Heroes'' Day, Kartini Day, Youth Pledge, and Batik Day.' WHERE parent_id IS NULL AND code_num = '07';
UPDATE categories SET name = 'Student Affairs', slug = 'student-affairs', description = 'Student Council (OSIS & MPK), Pilketos Smart Election, inaugurations, LDKS, anti-bullying, and character building.' WHERE parent_id IS NULL AND code_num = '08';
UPDATE categories SET name = 'Extracurriculars', slug = 'extracurriculars', description = 'Scouts (Pramuka), Youth Red Cross (PMR), Informatics, sports, arts, and academic clubs.' WHERE parent_id IS NULL AND code_num = '09';
UPDATE categories SET name = 'Field Trips & Outings', slug = 'field-trips-outings', description = 'Study tours, outing classes, field trips, educational visits, and school camping.' WHERE parent_id IS NULL AND code_num = '10';
UPDATE categories SET name = 'Graduation & Farewell', slug = 'graduation-farewell', description = 'Graduation announcements, Grade 9 farewell ceremonies, commencement backdrops, and honor roll tributes.' WHERE parent_id IS NULL AND code_num = '11';
UPDATE categories SET name = 'Teachers & Staff', slug = 'teachers-staff', description = 'Teacher appreciation, new staff onboarding, retirements, training sessions, and faculty meetings.' WHERE parent_id IS NULL AND code_num = '12';
UPDATE categories SET name = 'Parents & Committee', slug = 'parents-committee', description = 'Parent-teacher meetings, parenting workshops, school committee sessions, report card pickups, and invitations.' WHERE parent_id IS NULL AND code_num = '13';
UPDATE categories SET name = 'Announcements & Info', slug = 'announcements-info', description = 'Official notices, schedule updates, school holidays, reminders, and urgent advisories.' WHERE parent_id IS NULL AND code_num = '14';
UPDATE categories SET name = 'Social & Environment', slug = 'social-environment', description = 'Adiwiyata green initiatives, charity drives, tree planting, Clean Friday, and community service.' WHERE parent_id IS NULL AND code_num = '15';

-- Subcategories
UPDATE categories SET name = 'Academic Announcements', slug = 'academic-learning-academic-announcements' WHERE parent_id IS NOT NULL AND code_num = '01.1';
UPDATE categories SET name = 'Class Schedules', slug = 'academic-learning-class-schedules' WHERE parent_id IS NOT NULL AND code_num = '01.2';
UPDATE categories SET name = 'Exams & Assessments', slug = 'academic-learning-exams-assessments' WHERE parent_id IS NOT NULL AND code_num = '01.3';
UPDATE categories SET name = 'Remedial & Enrichment', slug = 'academic-learning-remedial-enrichment' WHERE parent_id IS NOT NULL AND code_num = '01.4';
UPDATE categories SET name = 'Literacy & Numeracy', slug = 'academic-learning-literacy-numeracy' WHERE parent_id IS NOT NULL AND code_num = '01.5';
UPDATE categories SET name = 'Learning Projects', slug = 'academic-learning-learning-projects' WHERE parent_id IS NOT NULL AND code_num = '01.6';
UPDATE categories SET name = 'Educational Seminars & Workshops', slug = 'academic-learning-educational-seminars-workshops' WHERE parent_id IS NOT NULL AND code_num = '01.7';

UPDATE categories SET name = 'Student Orientation (MPLS)', slug = 'school-events-student-orientation-mpls' WHERE parent_id IS NOT NULL AND code_num = '02.1';
UPDATE categories SET name = 'Staff Meetings & Briefings', slug = 'school-events-staff-meetings-briefings' WHERE parent_id IS NOT NULL AND code_num = '02.2';
UPDATE categories SET name = 'Workshops & Seminars', slug = 'school-events-workshops-seminars' WHERE parent_id IS NOT NULL AND code_num = '02.3';
UPDATE categories SET name = 'Guest Visits', slug = 'school-events-guest-visits' WHERE parent_id IS NOT NULL AND code_num = '02.4';
UPDATE categories SET name = 'Annual Events', slug = 'school-events-annual-events' WHERE parent_id IS NOT NULL AND code_num = '02.5';
UPDATE categories SET name = 'School Anniversary', slug = 'school-events-school-anniversary' WHERE parent_id IS NOT NULL AND code_num = '02.6';

UPDATE categories SET name = 'Student Achievements', slug = 'achievements-competitions-student-achievements' WHERE parent_id IS NOT NULL AND code_num = '03.1';
UPDATE categories SET name = 'Teacher Achievements', slug = 'achievements-competitions-teacher-achievements' WHERE parent_id IS NOT NULL AND code_num = '03.2';
UPDATE categories SET name = 'Competitions & Olympiads', slug = 'achievements-competitions-competitions-olympiads' WHERE parent_id IS NOT NULL AND code_num = '03.3';
UPDATE categories SET name = 'Regional & National Championships', slug = 'achievements-competitions-regional-national-championships' WHERE parent_id IS NOT NULL AND code_num = '03.4';
UPDATE categories SET name = 'Awards & Congratulations', slug = 'achievements-competitions-awards-congratulations' WHERE parent_id IS NOT NULL AND code_num = '03.5';

UPDATE categories SET name = 'Art Performances', slug = 'arts-culture-art-performances' WHERE parent_id IS NOT NULL AND code_num = '04.1';
UPDATE categories SET name = 'Dance & Music', slug = 'arts-culture-dance-music' WHERE parent_id IS NOT NULL AND code_num = '04.2';
UPDATE categories SET name = 'Theater & Karawitan', slug = 'arts-culture-theater-karawitan' WHERE parent_id IS NOT NULL AND code_num = '04.3';
UPDATE categories SET name = 'Batik & Javanese Heritage', slug = 'arts-culture-batik-javanese-heritage' WHERE parent_id IS NOT NULL AND code_num = '04.4';
UPDATE categories SET name = 'Exhibitions & Student Showcases', slug = 'arts-culture-exhibitions-student-showcases' WHERE parent_id IS NOT NULL AND code_num = '04.5';

UPDATE categories SET name = 'Class Meeting', slug = 'sports-health-class-meeting' WHERE parent_id IS NOT NULL AND code_num = '05.1';
UPDATE categories SET name = 'POPDA & Sports Tournaments', slug = 'sports-health-popda-sports-tournaments' WHERE parent_id IS NOT NULL AND code_num = '05.2';
UPDATE categories SET name = 'Gymnastics & Healthy Walk', slug = 'sports-health-gymnastics-healthy-walk' WHERE parent_id IS NOT NULL AND code_num = '05.3';
UPDATE categories SET name = 'School Clinic (UKS) & Student Health', slug = 'sports-health-school-clinic-uks-student-health' WHERE parent_id IS NOT NULL AND code_num = '05.4';

UPDATE categories SET name = 'Ramadan & Boarding Camp', slug = 'religious-affairs-ramadan-boarding-camp' WHERE parent_id IS NOT NULL AND code_num = '06.1';
UPDATE categories SET name = 'Eid al-Fitr & Halal Bihalal', slug = 'religious-affairs-eid-al-fitr-halal-bihalal' WHERE parent_id IS NOT NULL AND code_num = '06.2';
UPDATE categories SET name = 'Eid al-Adha', slug = 'religious-affairs-eid-al-adha' WHERE parent_id IS NOT NULL AND code_num = '06.3';
UPDATE categories SET name = 'Isra Mi''raj & Mawlid', slug = 'religious-affairs-isra-mi-raj-mawlid' WHERE parent_id IS NOT NULL AND code_num = '06.4';
UPDATE categories SET name = 'Religious Studies & Charity', slug = 'religious-affairs-religious-studies-charity' WHERE parent_id IS NOT NULL AND code_num = '06.5';

UPDATE categories SET name = 'Indonesian Independence Day', slug = 'national-days-indonesian-independence-day' WHERE parent_id IS NOT NULL AND code_num = '07.1';
UPDATE categories SET name = 'National Teachers'' Day', slug = 'national-days-national-teachers-day' WHERE parent_id IS NOT NULL AND code_num = '07.2';
UPDATE categories SET name = 'National Education Day', slug = 'national-days-national-education-day' WHERE parent_id IS NOT NULL AND code_num = '07.3';
UPDATE categories SET name = 'Heroes'' Day', slug = 'national-days-heroes-day' WHERE parent_id IS NOT NULL AND code_num = '07.4';
UPDATE categories SET name = 'Kartini Day', slug = 'national-days-kartini-day' WHERE parent_id IS NOT NULL AND code_num = '07.5';
UPDATE categories SET name = 'Youth Pledge Day', slug = 'national-days-youth-pledge-day' WHERE parent_id IS NOT NULL AND code_num = '07.6';
UPDATE categories SET name = 'Scout Day & National Batik Day', slug = 'national-days-scout-day-national-batik-day' WHERE parent_id IS NOT NULL AND code_num = '07.7';
UPDATE categories SET name = 'Mother''s Day, Children''s Day & Santri Day', slug = 'national-days-mother-s-day-children-s-day-santri-day' WHERE parent_id IS NOT NULL AND code_num = '07.8';

UPDATE categories SET name = 'Student Council (OSIS & MPK)', slug = 'student-affairs-student-council-osis-mpk' WHERE parent_id IS NOT NULL AND code_num = '08.1';
UPDATE categories SET name = 'Council Election & Inauguration', slug = 'student-affairs-council-election-inauguration' WHERE parent_id IS NOT NULL AND code_num = '08.2';
UPDATE categories SET name = 'Leadership Training (LDKS) & Character', slug = 'student-affairs-leadership-training-ldks-character' WHERE parent_id IS NOT NULL AND code_num = '08.3';
UPDATE categories SET name = 'Anti-Bullying & Discipline Campaigns', slug = 'student-affairs-anti-bullying-discipline-campaigns' WHERE parent_id IS NOT NULL AND code_num = '08.4';

UPDATE categories SET name = 'Scouts (Pramuka)', slug = 'extracurriculars-scouts-pramuka' WHERE parent_id IS NOT NULL AND code_num = '09.1';
UPDATE categories SET name = 'Youth Red Cross (PMR)', slug = 'extracurriculars-youth-red-cross-pmr' WHERE parent_id IS NOT NULL AND code_num = '09.2';
UPDATE categories SET name = 'Informatics & Robotics', slug = 'extracurriculars-informatics-robotics' WHERE parent_id IS NOT NULL AND code_num = '09.3';
UPDATE categories SET name = 'Sports & Arts Clubs', slug = 'extracurriculars-sports-arts-clubs' WHERE parent_id IS NOT NULL AND code_num = '09.4';
UPDATE categories SET name = 'Academic & Religious Clubs', slug = 'extracurriculars-academic-religious-clubs' WHERE parent_id IS NOT NULL AND code_num = '09.5';

UPDATE categories SET name = 'Study Tour & Outing Class', slug = 'field-trips-outings-study-tour-outing-class' WHERE parent_id IS NOT NULL AND code_num = '10.1';
UPDATE categories SET name = 'Educational Field Trips', slug = 'field-trips-outings-educational-field-trips' WHERE parent_id IS NOT NULL AND code_num = '10.2';
UPDATE categories SET name = 'School Camping', slug = 'field-trips-outings-school-camping' WHERE parent_id IS NOT NULL AND code_num = '10.3';

UPDATE categories SET name = 'Graduation Announcements', slug = 'graduation-farewell-graduation-announcements' WHERE parent_id IS NOT NULL AND code_num = '11.1';
UPDATE categories SET name = 'Grade 9 Farewell & Commencement', slug = 'graduation-farewell-grade-9-farewell-commencement' WHERE parent_id IS NOT NULL AND code_num = '11.2';
UPDATE categories SET name = 'Graduation Backdrops & Tributes', slug = 'graduation-farewell-graduation-backdrops-tributes' WHERE parent_id IS NOT NULL AND code_num = '11.3';
UPDATE categories SET name = 'Top Graduating Students', slug = 'graduation-farewell-top-graduating-students' WHERE parent_id IS NOT NULL AND code_num = '11.4';

UPDATE categories SET name = 'Teacher Appreciation', slug = 'teachers-staff-teacher-appreciation' WHERE parent_id IS NOT NULL AND code_num = '12.1';
UPDATE categories SET name = 'New Staff, Transfers & Retirement', slug = 'teachers-staff-new-staff-transfers-retirement' WHERE parent_id IS NOT NULL AND code_num = '12.2';
UPDATE categories SET name = 'Teacher Training, Workshops & Meetings', slug = 'teachers-staff-teacher-training-workshops-meetings' WHERE parent_id IS NOT NULL AND code_num = '12.3';

UPDATE categories SET name = 'Parent & Committee Meetings', slug = 'parents-committee-parent-committee-meetings' WHERE parent_id IS NOT NULL AND code_num = '13.1';
UPDATE categories SET name = 'Parenting & Briefings', slug = 'parents-committee-parenting-briefings' WHERE parent_id IS NOT NULL AND code_num = '13.2';
UPDATE categories SET name = 'Report Card Distribution & Invitations', slug = 'parents-committee-report-card-distribution-invitations' WHERE parent_id IS NOT NULL AND code_num = '13.3';

UPDATE categories SET name = 'Official Announcements', slug = 'announcements-info-official-announcements' WHERE parent_id IS NOT NULL AND code_num = '14.1';
UPDATE categories SET name = 'Schedule Changes & Holidays', slug = 'announcements-info-schedule-changes-holidays' WHERE parent_id IS NOT NULL AND code_num = '14.2';
UPDATE categories SET name = 'Important Reminders & Notices', slug = 'announcements-info-important-reminders-notices' WHERE parent_id IS NOT NULL AND code_num = '14.3';

UPDATE categories SET name = 'Adiwiyata & Green Campus', slug = 'social-environment-adiwiyata-green-campus' WHERE parent_id IS NOT NULL AND code_num = '15.1';
UPDATE categories SET name = 'Social Outreach & Donations', slug = 'social-environment-social-outreach-donations' WHERE parent_id IS NOT NULL AND code_num = '15.2';
UPDATE categories SET name = 'Clean Friday & Community Service', slug = 'social-environment-clean-friday-community-service' WHERE parent_id IS NOT NULL AND code_num = '15.3';

-- 10 Color Themes
UPDATE themes SET usage_hint = 'Primary school identity, official notices, and academic portal.' WHERE slug = 'dawe-blue';
UPDATE themes SET usage_hint = 'Adiwiyata green campus, UKS health, religious programs, and learning.' WHERE slug = 'education-green';
UPDATE themes SET usage_hint = 'Competition awards, olympiads, POPDA victories, and student/teacher honors.' WHERE slug = 'achievement-gold';
UPDATE themes SET usage_hint = 'MPLS orientation, Class Meeting, OSIS/MPK, clubs, and student spirit.' WHERE slug = 'youth-orange';
UPDATE themes SET usage_hint = 'Art showcases, student exhibitions, creative literacy, and innovation workshops.' WHERE slug = 'creative-purple';
UPDATE themes SET usage_hint = 'Batik Day, Javanese culture, karawitan, Kartini Day, and Kudus local heritage.' WHERE slug = 'heritage-earth';
UPDATE themes SET usage_hint = 'Formal ceremonies, Grade 9 graduation, inaugurations, and Teachers'' Day.' WHERE slug = 'navy-gold';
UPDATE themes SET usage_hint = 'Daily social media posts, Instagram Feed/Story updates, and morning briefings.' WHERE slug = 'sky-blue';
UPDATE themes SET usage_hint = 'Parenting events, Children''s Day, Mother''s Day, and parent-friendly notices.' WHERE slug = 'soft-pastel';
UPDATE themes SET usage_hint = 'Special ad-hoc events or Indonesian Independence Day (Red & White).' WHERE slug = 'custom-school-theme';

-- 14 Formats
UPDATE formats SET name = 'Banner', slug = 'banner', media_type = 'Print Banner', print_guideline = 'Flexi 280–340 gsm vinyl, export as PDF Print at 150 dpi (1:1 scale), add grommets every 50 cm.' WHERE slug = 'banner';
UPDATE formats SET name = 'Poster', slug = 'poster', media_type = 'Print / Digital Poster', print_guideline = 'Art Carton 210–260 gsm A3 paper, export as CMYK PDF Print with a 3 mm bleed margin.' WHERE slug = 'poster';
UPDATE formats SET name = 'Flyer', slug = 'flyer', media_type = 'Handout Flyer', print_guideline = 'Art Paper 120–150 gsm A5 size, ideal for handouts or school bulletin boards.' WHERE slug = 'flyer';
UPDATE formats SET name = 'Instagram Feed', slug = 'instagram-feed', media_type = 'Instagram Social Media', print_guideline = 'Export high-quality PNG/JPG at 1080×1350 px (4:5 portrait ratio optimal for Instagram Feed).' WHERE slug = 'instagram-feed';
UPDATE formats SET name = 'WhatsApp', slug = 'whatsapp', media_type = 'Parent / Teacher WhatsApp Broadcast', print_guideline = 'Export 1080×1080 px JPG so typography stays crisp even after WhatsApp compression.' WHERE slug = 'whatsapp';
UPDATE formats SET name = 'Story', slug = 'story', media_type = 'IG Story / WhatsApp Status', print_guideline = 'Leave a 250 px safe margin at top and bottom so text is never covered by UI overlays.' WHERE slug = 'story';
UPDATE formats SET name = 'Backdrop', slug = 'backdrop', media_type = 'Stage / Hall Backdrop', print_guideline = 'Flexi Korea Matte 340–440 gsm (anti-glare under stage lights) with pocket or hem finishing.' WHERE slug = 'backdrop';
UPDATE formats SET name = 'Certificate', slug = 'certificate', media_type = 'Official Award / Certificate', print_guideline = 'Linen / Concorde / Art Carton 260 gsm A4 Landscape, reserve signature block for the Principal.' WHERE slug IN ('sertifikat', 'certificate');
UPDATE formats SET name = 'Invitation', slug = 'invitation', media_type = 'Digital & Print Invitation', print_guideline = 'Export PDF for official printed letters and PNG for parent/committee WhatsApp groups.' WHERE slug IN ('undangan', 'invitation');
UPDATE formats SET name = 'Street Banner', slug = 'street-banner', media_type = 'Roadside / School Gate Banner', print_guideline = 'Outdoor Flexi 280 gsm with high-contrast text for clear visibility from Jalan Raya Kudus–Colo.' WHERE slug IN ('spanduk', 'street-banner');
UPDATE formats SET name = 'Presentation', slug = 'presentation', media_type = 'Meeting / Classroom Slides', print_guideline = '16:9 widescreen ratio for hall/classroom projectors, export PDF or PPTX from Canva.' WHERE slug IN ('presentasi', 'presentation');
UPDATE formats SET name = 'Thumbnail', slug = 'thumbnail', media_type = 'YouTube / School Website Thumbnail', print_guideline = 'Export JPG/PNG under 2 MB at 1280×720 px for video covers or news article headers.' WHERE slug = 'thumbnail';
UPDATE formats SET name = 'X-Banner', slug = 'x-banner', media_type = 'Lobby Standing X-Banner', print_guideline = 'Albatros material with matte/glossy lamination at 60×160 cm and 4 corner eyelets.' WHERE slug = 'x-banner';
UPDATE formats SET name = 'Brochure', slug = 'brochure', media_type = 'Admissions / School Profile Brochure', default_ratio = 'A4 Tri-Fold', print_guideline = 'Art Paper 150 gsm double-sided A4 print using the 3-panel tri-fold layout guides.' WHERE slug IN ('brosur', 'brochure');

-- Brand Default Assets
UPDATE brand_assets SET title = 'SPENSADA HUB Horizontal Logo', description = 'Official horizontal lockup for banner headers, presentation title slides, and digital publications.' WHERE external_font_url = '/api/assets/brand-default/logo';
UPDATE brand_assets SET title = 'SMP Negeri 1 Dawe Shield Emblem (PRIMA)', description = 'Official Navy & Gold shield crest for poster watermarks, certificates, and school banners.' WHERE external_font_url = '/api/assets/brand-default/crest';
UPDATE brand_assets SET title = 'SPENSADA Academic Geometric Pattern', description = 'Transparent academic background pattern element to enrich posters and flyers.' WHERE external_font_url = '/api/assets/brand-default/pattern';

-- Seeded Templates (TPL-DAWE-001..016)
UPDATE templates SET
  title = 'Main Welcome Banner — Student Orientation (MPLS) 2026',
  slug = 'tpl-dawe-001-main-welcome-banner-student-orientation-mpls-2026',
  media_label = 'Print Banner',
  description = 'Main gate and school hall banner template for Student Orientation (MPLS) welcoming incoming Grade 7 students.',
  tags_json = '["MPLS","New Students","Banner","2026"]',
  print_specs = 'Flexi 340 gsm vinyl 300×100 cm, 6 grommets top/bottom, export as PDF Print.',
  caption_template = 'Welcome New Students of SMP Negeri 1 Dawe Academic Year 2026/2027! Let us grow together into a PRIMA generation. #MPLS2026 #SpensadaPrima #SMP1DaweKudus'
WHERE code = 'TPL-DAWE-001';

UPDATE templates SET
  title = 'Instagram Feed — Welcome to MPLS 2026',
  slug = 'tpl-dawe-002-instagram-feed-welcome-to-mpls-2026',
  media_label = 'Instagram Social Media',
  description = '4:5 Instagram Feed template for welcoming new students and sharing the Day 1 MPLS orientation schedule.',
  tags_json = '["MPLS","Instagram","Social Media","2026"]',
  print_specs = 'Digital PNG 1080×1350 px (4:5 ratio) for official Instagram @smp1dawe. Keep the school emblem pinned in the top-right corner.',
  caption_template = 'Hello Future Leaders of SPENSADA! Check out the Day 1 MPLS schedule and essentials on the next slides. Tag @smp1dawe #MPLSSpensada #SMP1DaweKudus'
WHERE code = 'TPL-DAWE-002';

UPDATE templates SET
  title = 'IG Story & WA Status — MPLS Daily Briefing',
  slug = 'tpl-dawe-003-ig-story-wa-status-mpls-daily-briefing',
  media_label = 'IG Story / WhatsApp Status',
  description = 'Vertical 9:16 template for quick MPLS daily announcements on Instagram Story and homeroom WhatsApp Status.',
  tags_json = '["MPLS","Story","WhatsApp","2026"]',
  print_specs = 'Digital PNG 1080×1920 px. Keep a 250 px top and bottom safe margin for text.',
  caption_template = 'Today''s MPLS update from SMP 1 Dawe — stay tuned for official school news!'
WHERE code = 'TPL-DAWE-003';

UPDATE templates SET
  title = 'Street Banner — 81st Indonesian Independence Day',
  slug = 'tpl-dawe-004-street-banner-81st-indonesian-independence-day',
  media_label = 'Roadside / School Gate Banner',
  description = 'Official roadside and front-gate banner commemorating Indonesian Independence Day at SMP Negeri 1 Dawe Kudus.',
  tags_json = '["Independence Day","August 17","Street Banner","National"]',
  print_specs = 'Outdoor Flexi 280 gsm 400×100 cm, mounted on the school front fence along Jl. Raya Kudus–Colo.',
  caption_template = 'Happy 81st Independence Day, Republic of Indonesia! SMP Negeri 1 Dawe Kudus moves forward nurturing resilient achievers. #HUTRI #SpensadaPrima'
WHERE code = 'TPL-DAWE-004';

UPDATE templates SET
  title = 'Poster — Independence Day Inter-Class Competitions',
  slug = 'tpl-dawe-005-poster-independence-day-inter-class-competitions',
  media_label = 'Print / Digital Poster',
  description = 'Event poster detailing Independence Day competition categories and registration rules for bulletin boards and class chats.',
  tags_json = '["Independence Day","Competitions","Poster","OSIS"]',
  print_specs = 'Print on Art Carton A3 (29.7×42 cm) for classroom bulletin boards & export PNG for WhatsApp groups.',
  caption_template = 'Rally your class team! Sign up for the August 17 celebration games with the SPENSADA Student Council. #Lomba17an #OSISSpensada'
WHERE code = 'TPL-DAWE-005';

UPDATE templates SET
  title = 'WhatsApp Card — Independence Day Schedule Broadcast',
  slug = 'tpl-dawe-006-whatsapp-card-independence-day-schedule-broadcast',
  media_label = 'Parent / Teacher WhatsApp Broadcast',
  description = 'Square 1:1 information card optimized for crisp readability in class and parent WhatsApp broadcasts.',
  tags_json = '["Independence Day","WhatsApp","Broadcast"]',
  print_specs = 'Export as 1080×1080 px JPG.',
  caption_template = 'SMP 1 Dawe Independence Day Competition Schedule. All students are expected to arrive by 07:00 WIB.'
WHERE code = 'TPL-DAWE-006';

UPDATE templates SET
  title = 'Banner — Spensada Pilketos Smart Election',
  slug = 'tpl-dawe-007-banner-spensada-pilketos-smart-election',
  media_label = 'Print Banner',
  description = 'Official banner for the Digital-Voting Student Council (OSIS) Presidential Election at SMP Negeri 1 Dawe.',
  tags_json = '["Pilketos","OSIS","Digital Voting","Student Affairs"]',
  print_specs = 'Flexi 340 gsm vinyl 300×100 cm for the school digital polling area.',
  caption_template = 'Cast your vote wisely in the Spensada Pilketos Smart Election! #PilketosSpensada #SchoolDemocracy'
WHERE code = 'TPL-DAWE-007';

UPDATE templates SET
  title = 'IG Feed — Student Council Candidate Profiles',
  slug = 'tpl-dawe-008-ig-feed-student-council-candidate-profiles',
  media_label = 'Instagram Social Media',
  description = 'Multi-slide carousel template showcasing the vision, mission, and key programs of the 2026/2027 OSIS candidates.',
  tags_json = '["OSIS","Pilketos","Instagram","Candidate Profiles"]',
  print_specs = 'Export PNG at 1080×1350 px across all candidate carousel slides for consistency.',
  caption_template = 'Meet the vision, mission, and flagship programs of SMP Negeri 1 Dawe''s Student Council Candidates! #PilketosSpensada'
WHERE code = 'TPL-DAWE-008';

UPDATE templates SET
  title = 'National Teachers'' Day Tribute — Navy Gold',
  slug = 'tpl-dawe-009-national-teachers-day-tribute-navy-gold',
  media_label = 'Instagram Social Media',
  description = 'Formal Navy Gold graphic celebrating National Teachers'' Day (November 25) and honoring dedicated faculty members.',
  tags_json = '["Teachers Day","Faculty","November 25","Formal"]',
  print_specs = 'Digital PNG 1080×1350 px — replace center photo frame and save as a copy.',
  caption_template = 'Happy National Teachers'' Day! Thank you to every teacher at SMP Negeri 1 Dawe for your wisdom, example, and dedication. #NationalTeachersDay #SpensadaPrima'
WHERE code = 'TPL-DAWE-009';

UPDATE templates SET
  title = 'Official Certificate — Outstanding Students & Teachers',
  slug = 'tpl-dawe-010-official-certificate-outstanding-students-teachers',
  media_label = 'Official Award / Certificate',
  description = 'Official A4 Landscape certificate with letter numbering block, school emblem, and Principal signature space.',
  tags_json = '["Certificate","Award","Achievement","POPDA","Teachers"]',
  print_specs = 'Linen / Concorde 260 gsm A4 Landscape cardstock, export as high-resolution PDF Print.',
  caption_template = 'Official Award Certificate of SMP Negeri 1 Dawe Kudus.'
WHERE code = 'TPL-DAWE-010';

UPDATE templates SET
  title = 'Poster — Class Meeting & Sports Tournament',
  slug = 'tpl-dawe-011-poster-class-meeting-sports-tournament',
  media_label = 'Print / Digital Poster',
  description = 'End-of-semester Class Meeting match schedule and event poster (futsal, volleyball, esports, and clean class awards).',
  tags_json = '["Class Meeting","Sports","Poster","December"]',
  print_specs = 'A3 Poster on Art Carton 210 gsm or PNG export for notice boards and WhatsApp.',
  caption_template = 'Celebrate sportsmanship and class teamwork at SPENSADA Class Meeting! #ClassMeeting #SpensadaPrima'
WHERE code = 'TPL-DAWE-011';

UPDATE templates SET
  title = 'Instagram Feed — POPDA & Championship Congratulations',
  slug = 'tpl-dawe-012-instagram-feed-popda-championship-congratulations',
  media_label = 'Instagram Social Media',
  description = 'Quick-turnaround congratulatory post celebrating student medals and competition victories (POPDA, Karate, Athletics, OSN, FLS2N).',
  tags_json = '["Achievements","POPDA","Champions","Congratulations"]',
  print_specs = 'PNG 1080×1350 px for official Instagram @smp1dawe & school website smp1dawekudus.sch.id.',
  caption_template = 'Proud moment! Congratulations to our talented students at SMP Negeri 1 Dawe Kudus (@smp1dawe). Keep inspiring! #PrestasiSpensada #SpensadaPrima'
WHERE code = 'TPL-DAWE-012';

UPDATE templates SET
  title = 'Stage Backdrop — Grade 9 Farewell & Graduation',
  slug = 'tpl-dawe-013-stage-backdrop-grade-9-farewell-graduation',
  media_label = 'Stage / Hall Backdrop',
  description = 'Grand stage backdrop design for Grade 9 commencement, farewell ceremony, and graduation announcements.',
  tags_json = '["Graduation","Farewell","Backdrop","Commencement"]',
  print_specs = 'Flexi Korea Matte 440 gsm 400×250 cm, finished with frame pockets.',
  caption_template = 'Congratulations to the graduating class of SMP Negeri 1 Dawe! Reach for the highest stars. #KelulusanSpensada'
WHERE code = 'TPL-DAWE-013';

UPDATE templates SET
  title = 'Poster — Adiwiyata Green Campus & Clean Friday',
  slug = 'tpl-dawe-014-poster-adiwiyata-green-campus-clean-friday',
  media_label = 'Print / Digital Poster',
  description = 'Visual campaign for green school stewardship, waste sorting, energy conservation, and Clean Friday at SPENSADA.',
  tags_json = '["Adiwiyata","Environment","Green Campus","PRIMA"]',
  print_specs = 'Matte-laminated A3 poster for classroom corners and school garden areas.',
  caption_template = 'Keep it clean, keep it green — building an inspiring and sustainable SMP 1 Dawe! #AdiwiyataSpensada #PRIMA'
WHERE code = 'TPL-DAWE-014';

UPDATE templates SET
  title = 'Presentation Deck — Faculty Meetings & Co-Curriculars',
  slug = 'tpl-dawe-015-presentation-deck-faculty-meetings-co-curriculars',
  media_label = 'Meeting / Classroom Slides',
  description = 'Official teacher slide deck template for faculty meetings, parent briefings, and classroom learning projects.',
  tags_json = '["Presentation","Meetings","Academic","Slides"]',
  print_specs = 'Export as 16:9 widescreen PDF or PPTX.',
  caption_template = 'Official Presentation Deck of SMP Negeri 1 Dawe Kudus.'
WHERE code = 'TPL-DAWE-015';

UPDATE templates SET
  title = 'Invitation — Parent-Teacher Meeting & Report Card Pickup',
  slug = 'tpl-dawe-016-invitation-parent-teacher-meeting-report-card-pickup',
  media_label = 'Digital & Print Invitation',
  description = 'Clean digital and printable invitation card for inviting parents/guardians and school committee members.',
  tags_json = '["Invitation","Parents","Report Card","Committee"]',
  print_specs = 'Print A5 on HVS/Art Paper or export PNG for homeroom WhatsApp groups.',
  caption_template = 'Dear Parents and Guardians of SMP Negeri 1 Dawe, we warmly invite you to attend according to the attached schedule.'
WHERE code = 'TPL-DAWE-016';

UPDATE template_versions
SET version_label = 'v1.0 — AY 2026/2027',
    changelog = 'Initial official template release for SMP Negeri 1 Dawe Kudus.'
WHERE version_number = 1 AND (version_label = 'v1.0 — TA 2026/2027' OR changelog = 'Rilis perdana template resmi SMP Negeri 1 Dawe Kudus.');

-- Template Packs
UPDATE template_packs SET title = 'MPLS 2026 Publication Pack', slug = 'pck-dawe-001-mpls-2026-publication-pack', description = 'Complete new-student orientation kit: Gate Banner, Instagram Feed, and IG/WA Story.' WHERE code = 'PCK-DAWE-001';
UPDATE template_packs SET title = '81st Independence Day Pack', slug = 'pck-dawe-002-81st-independence-day-pack', description = 'August 17 celebration bundle: roadside street banner, competition poster, and WhatsApp broadcast card.' WHERE code = 'PCK-DAWE-002';
UPDATE template_packs SET title = 'Spensada Pilketos Smart Election Pack', slug = 'pck-dawe-003-spensada-pilketos-smart-election-pack', description = 'Digital voting visual kit for the 2026/2027 Student Council (OSIS) election.' WHERE code = 'PCK-DAWE-003';
UPDATE template_packs SET title = 'Semester 1 Class Meeting & Awards Pack', slug = 'pck-dawe-004-semester-1-class-meeting-awards-pack', description = 'Inter-class sports tournament schedule poster and winners'' certificates.' WHERE code = 'PCK-DAWE-004';

UPDATE template_pack_items SET item_label = 'Main Gate & Hall Banner' WHERE pack_id = (SELECT id FROM template_packs WHERE code = 'PCK-DAWE-001') AND sort_order = 1;
UPDATE template_pack_items SET item_label = 'Welcome Instagram Feed' WHERE pack_id = (SELECT id FROM template_packs WHERE code = 'PCK-DAWE-001') AND sort_order = 2;
UPDATE template_pack_items SET item_label = 'Daily MPLS IG Story / WA Status' WHERE pack_id = (SELECT id FROM template_packs WHERE code = 'PCK-DAWE-001') AND sort_order = 3;

UPDATE template_pack_items SET item_label = 'School Gate Street Banner' WHERE pack_id = (SELECT id FROM template_packs WHERE code = 'PCK-DAWE-002') AND sort_order = 1;
UPDATE template_pack_items SET item_label = 'Competition Schedule Poster' WHERE pack_id = (SELECT id FROM template_packs WHERE code = 'PCK-DAWE-002') AND sort_order = 2;
UPDATE template_pack_items SET item_label = 'Class WhatsApp Broadcast Card' WHERE pack_id = (SELECT id FROM template_packs WHERE code = 'PCK-DAWE-002') AND sort_order = 3;

UPDATE template_pack_items SET item_label = 'Digital Polling Area Banner' WHERE pack_id = (SELECT id FROM template_packs WHERE code = 'PCK-DAWE-003') AND sort_order = 1;
UPDATE template_pack_items SET item_label = 'Candidate Profile Instagram Feed' WHERE pack_id = (SELECT id FROM template_packs WHERE code = 'PCK-DAWE-003') AND sort_order = 2;
UPDATE template_pack_items SET item_label = 'Committee & OSIS Officer Certificate' WHERE pack_id = (SELECT id FROM template_packs WHERE code = 'PCK-DAWE-003') AND sort_order = 3;

UPDATE template_pack_items SET item_label = 'Class Meeting Schedule Poster' WHERE pack_id = (SELECT id FROM template_packs WHERE code = 'PCK-DAWE-004') AND sort_order = 1;
UPDATE template_pack_items SET item_label = 'IG Feed Winners Congratulations' WHERE pack_id = (SELECT id FROM template_packs WHERE code = 'PCK-DAWE-004') AND sort_order = 2;
UPDATE template_pack_items SET item_label = 'Competition Winner Certificate' WHERE pack_id = (SELECT id FROM template_packs WHERE code = 'PCK-DAWE-004') AND sort_order = 3;

-- Seeded Calendar Events & Tasks
UPDATE events SET title = 'Student Orientation (MPLS) & Club Fair 2026', slug = 'evt-2627-001-student-orientation-mpls-club-fair-2026', location = 'Courtyard & Main Hall, SMP Negeri 1 Dawe', description = 'School Orientation Program (MPLS) for incoming Grade 7 students in Academic Year 2026/2027.' WHERE code = 'EVT-2627-001';
UPDATE events SET title = '81st Indonesian Independence Day Celebration', slug = 'evt-2627-002-81st-indonesian-independence-day-celebration', location = 'Main Field, SMP Negeri 1 Dawe', description = 'Flag-raising ceremony and inter-class Independence Day competition series.' WHERE code = 'EVT-2627-002';
UPDATE events SET title = 'School Committee Meeting & Parent Curriculum Briefing', slug = 'evt-2627-003-school-committee-meeting-parent-curriculum-briefing', location = 'Main Hall, SMP Negeri 1 Dawe', description = 'Gathering for Grade 7–9 parents, the school committee, and the curriculum team.' WHERE code = 'EVT-2627-003';
UPDATE events SET title = 'Spensada Pilketos Smart Election & Batik Day', slug = 'evt-2627-004-spensada-pilketos-smart-election-batik-day', location = 'Digital Polling Station & Computer Lab', description = 'Digital-voting Student Council (OSIS) election for 2026/2027 alongside Youth Pledge & National Batik Day.' WHERE code = 'EVT-2627-004';
UPDATE events SET title = 'Heroes'' Day & National Teachers'' Day Commemoration', slug = 'evt-2627-005-heroes-day-national-teachers-day-commemoration', location = 'Ceremony Ground, SMP Negeri 1 Dawe', description = 'National Teachers'' Day ceremony and award presentation for inspiring educators.' WHERE code = 'EVT-2627-005';
UPDATE events SET title = 'Semester 1 Class Meeting & Report Card Distribution', slug = 'evt-2627-006-semester-1-class-meeting-report-card-distribution', location = 'Sports Court & Classrooms', description = 'Post-exam inter-class sports and creativity tournaments followed by Semester 1 report card pickup.' WHERE code = 'EVT-2627-006';
UPDATE events SET title = 'Semester 2 Kickoff & Adiwiyata Green Action', slug = 'evt-2627-007-semester-2-kickoff-adiwiyata-green-action', location = 'Campus Grounds, SMP Negeri 1 Dawe', description = 'Clean Friday campaign, tree planting, and Adiwiyata classroom garden beautification.' WHERE code = 'EVT-2627-007';
UPDATE events SET title = 'Student Leadership Camp (LDKS) & Olympiad Coaching', slug = 'evt-2627-008-student-leadership-camp-ldks-olympiad-coaching', location = 'SMP 1 Dawe & Muria Highlands', description = 'Basic Student Leadership Training (LDKS) alongside OSN and FLS2N olympiad preparation highlights.' WHERE code = 'EVT-2627-008';
UPDATE events SET title = 'Ramadan Boarding Camp & Social Charity Drive', slug = 'evt-2627-009-ramadan-boarding-camp-social-charity-drive', location = 'School Mosque & Main Hall, SMP 1 Dawe', description = 'Ramadan spiritual enrichment, religious study sessions, and Spensada community charity drive.' WHERE code = 'EVT-2627-009';
UPDATE events SET title = 'Student Project Showcase, Karawitan & Kartini Day', slug = 'evt-2627-010-student-project-showcase-karawitan-kartini-day', location = 'Courtyard & School Pavilion', description = 'Grade 7–9 project exhibition, karawitan traditional ensemble, batik display, and Kartini Day celebration.' WHERE code = 'EVT-2627-010';
UPDATE events SET title = 'POPDA Kudus Contingent & Grade 9 Farewell Ceremony', slug = 'evt-2627-011-popda-kudus-contingent-grade-9-farewell-ceremony', location = 'GOR Kudus & Main Hall, SMP 1 Dawe', description = 'Athlete support for POPDA Kudus alongside the Grade 9 graduation and farewell ceremony.' WHERE code = 'EVT-2627-011';
UPDATE events SET title = 'Graduation Results, Final Reports & Admissions Prep', slug = 'evt-2627-012-graduation-results-final-reports-admissions-prep', location = 'SMP Negeri 1 Dawe Kudus', description = 'Official graduation announcement, promotion report cards, and new academic year admissions materials.' WHERE code = 'EVT-2627-012';

UPDATE event_tasks SET title = 'Main Gate & Hall MPLS Banner' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-001') AND sort_order = 1;
UPDATE event_tasks SET title = 'Welcome New Students Instagram Feed' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-001') AND sort_order = 2;
UPDATE event_tasks SET title = 'Daily MPLS Schedule IG & WA Story' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-001') AND sort_order = 3;

UPDATE event_tasks SET title = 'Front-Gate 81st Independence Day Street Banner' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-002') AND sort_order = 1;
UPDATE event_tasks SET title = 'Independence Day Competition Events Poster' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-002') AND sort_order = 2;

UPDATE event_tasks SET title = 'Digital & Print Parent Meeting Invitation' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-003') AND sort_order = 1;
UPDATE event_tasks SET title = 'School Programs Presentation Slides' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-003') AND sort_order = 2;

UPDATE event_tasks SET title = 'Pilketos Smart Election Main Banner' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-004') AND sort_order = 1;
UPDATE event_tasks SET title = 'OSIS Candidate Profiles IG Carousel' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-004') AND sort_order = 2;

UPDATE event_tasks SET title = 'National Teachers'' Day Tribute IG Feed' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-005') AND sort_order = 1;
UPDATE event_tasks SET title = 'Inspiring Teacher Award Certificates' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-005') AND sort_order = 2;

UPDATE event_tasks SET title = 'Class Meeting Match Schedule Poster' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-006') AND sort_order = 1;
UPDATE event_tasks SET title = 'Semester 1 Report Card Invitation' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-006') AND sort_order = 2;
UPDATE event_tasks SET title = 'Class Meeting Winners Certificates' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-006') AND sort_order = 3;
UPDATE event_tasks SET title = 'Daily Score Recap WhatsApp Broadcast' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-006') AND sort_order = 4;

UPDATE event_tasks SET title = 'Adiwiyata & Waste Sorting Campaign Poster' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-007') AND sort_order = 1;
UPDATE event_tasks SET title = 'Olympiad Finalists Congratulations Post' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-008') AND sort_order = 1;
UPDATE event_tasks SET title = 'Ramadan Boarding Camp Welcome Banner' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-009') AND sort_order = 1;
UPDATE event_tasks SET title = 'Spensada Showcase Stage Backdrop' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-010') AND sort_order = 1;
UPDATE event_tasks SET title = 'Grade 9 Farewell Stage Backdrop' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-011') AND sort_order = 1;
UPDATE event_tasks SET title = 'POPDA Athletes Appreciation IG Feed' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-011') AND sort_order = 2;
UPDATE event_tasks SET title = 'Year-End Academic Evaluation Slides' WHERE event_id = (SELECT id FROM events WHERE code = 'EVT-2627-012') AND sort_order = 1;

UPDATE event_tasks SET notes = 'Use the official school template and double-check event spelling before printing or publishing.' WHERE notes = 'Gunakan template resmi sekolah dan periksa ejaan nama kegiatan sebelum cetak/tayang.';
UPDATE event_tasks SET review_notes = 'Clean layout, emblem placement and dimensions meet school standards.' WHERE review_notes = 'Desain rapi, logo dan ukuran sesuai standar sekolah.';
UPDATE event_tasks SET print_status_notes = 'Published & documented' WHERE print_status_notes = 'Terpublikasi & terdokumentasi';

-- Rebuild FTS5 search index with English titles, categories, formats, and descriptions
DELETE FROM search_fts;

INSERT INTO search_fts (entity_type, entity_id, code, title, subtitle, tags, body)
SELECT
  'template',
  t.id,
  t.code,
  t.title,
  COALESCE(f.name, '') || ' • ' || COALESCE(c.name, '') || CASE WHEN sc.name IS NOT NULL AND sc.name != '' THEN ' / ' || sc.name ELSE '' END || ' • ' || COALESCE(th.name, ''),
  CASE WHEN t.tags_json = '[]' THEN '' ELSE REPLACE(REPLACE(REPLACE(t.tags_json, '["', ''), '"]', ''), '","', ' ') END,
  t.description || ' ' || t.media_label || ' ' || t.slug
FROM templates t
LEFT JOIN categories c ON c.id = t.category_id
LEFT JOIN categories sc ON sc.id = t.subcategory_id
LEFT JOIN formats f ON f.id = t.format_id
LEFT JOIN themes th ON th.id = t.theme_id;

INSERT INTO search_fts (entity_type, entity_id, code, title, subtitle, tags, body)
SELECT
  'pack',
  p.id,
  p.code,
  p.title,
  'Template Pack • ' || COALESCE(c.name, '') || ' • ' || COALESCE(th.name, ''),
  COALESCE(c.name, ''),
  p.description
FROM template_packs p
LEFT JOIN categories c ON c.id = p.category_id
LEFT JOIN themes th ON th.id = p.theme_id;

INSERT INTO search_fts (entity_type, entity_id, code, title, subtitle, tags, body)
SELECT
  'event',
  e.id,
  e.code,
  e.title,
  'Event • ' || COALESCE(c.name, '') || ' • ' || e.start_date,
  COALESCE(c.name, ''),
  e.description || ' ' || e.location
FROM events e
LEFT JOIN categories c ON c.id = e.category_id;

INSERT INTO search_fts (entity_type, entity_id, code, title, subtitle, tags, body)
SELECT
  'task',
  t.id,
  e.code,
  t.title,
  'Design Task • ' || e.title || CASE WHEN f.name IS NOT NULL AND f.name != '' THEN ' • ' || f.name ELSE '' END,
  COALESCE(f.name, ''),
  t.notes
FROM event_tasks t
JOIN events e ON e.id = t.event_id
LEFT JOIN formats f ON f.id = t.format_id;
