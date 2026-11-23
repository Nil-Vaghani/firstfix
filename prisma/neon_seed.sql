--
-- PostgreSQL database dump
--

\restrict fWLFqhowA6tu9ixeWXq3wvSyoyMnmBzl5H4pAknFs1lytpccnUl3snWLDUqRoVi

-- Dumped from database version 18.6 (Debian 18.6-3)
-- Dumped by pg_dump version 18.6 (Debian 18.6-3)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: Organization; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public."Organization" VALUES ('cmwteddc40000cjqzxc3egm92', 'FirstFix Demo', 'demo', NULL, '2026-11-23 15:05:02.404', '2026-11-23 15:05:02.404');


--
-- Data for Name: User; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public."User" VALUES ('cmwteddjk0006cjqzvt15vfue', 'installer@demo.firstfix.app', '2026-11-23 15:05:02.672', 'Marcus Weber', '$2b$12$SEOr2s0ESyOb97M7ux4SjuyaywLF4RqJiBF8jrETr/3XPOr8LSvMG', 'INSTALLER', 'ACTIVE', 'cmwteddc40000cjqzxc3egm92', '2026-11-23 15:05:02.673', '2026-11-23 16:25:55.38', '2026-11-23 16:25:55.378', 0, NULL);
INSERT INTO public."User" VALUES ('cmwteddji0002cjqz6h56r0lf', 'admin@demo.firstfix.app', '2026-11-23 15:05:02.669', 'Alex Becker', '$2b$12$SEOr2s0ESyOb97M7ux4SjuyaywLF4RqJiBF8jrETr/3XPOr8LSvMG', 'ORG_ADMIN', 'ACTIVE', 'cmwteddc40000cjqzxc3egm92', '2026-11-23 15:05:02.67', '2026-11-23 15:05:02.67', NULL, 0, NULL);
INSERT INTO public."User" VALUES ('cmwteddjj0004cjqzjbwafn53', 'ops@demo.firstfix.app', '2026-11-23 15:05:02.671', 'Kara Fischer', '$2b$12$SEOr2s0ESyOb97M7ux4SjuyaywLF4RqJiBF8jrETr/3XPOr8LSvMG', 'OPS', 'ACTIVE', 'cmwteddc40000cjqzxc3egm92', '2026-11-23 15:05:02.672', '2026-11-23 16:25:48.069', '2026-11-23 16:25:48.067', 0, NULL);


--
-- Data for Name: Account; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: AuditLog; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: Building; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public."Building" VALUES ('cmwteddjr000lcjqzschf6qn0', '2201 Westlake Ave', 'Seattle', '98121', 32, 'District Steam (Existing)', 'cmwteddc40000cjqzxc3egm92');
INSERT INTO public."Building" VALUES ('cmwteddjr000icjqz6bfb6s12', '1204 Congress Ave', 'Austin', '78701', 18, 'Gas Furnace (Existing)', 'cmwteddc40000cjqzxc3egm92');
INSERT INTO public."Building" VALUES ('cmwteddjr000mcjqzxmj4fulq', '340 Commonwealth Ave', 'Boston', '02115', 40, 'Oil Boiler (Existing)', 'cmwteddc40000cjqzxc3egm92');
INSERT INTO public."Building" VALUES ('cmwteddjr000kcjqzzlglevrh', '850 E 17th Ave', 'Denver', '80218', 24, 'Gas Furnace (Existing)', 'cmwteddc40000cjqzxc3egm92');
INSERT INTO public."Building" VALUES ('cmwteddju000ocjqzi4nipkww', '450 Colorado Blvd', 'Denver', '80206', 12, 'Gas Furnace (Existing)', 'cmwteddc40000cjqzxc3egm92');
INSERT INTO public."Building" VALUES ('cmwteddju000qcjqz2wxtj32e', '701 Brazos St', 'Austin', '78701', 28, 'Gas Furnace (Existing)', 'cmwteddc40000cjqzxc3egm92');


--
-- Data for Name: Subcontractor; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public."Subcontractor" VALUES ('cmwteddjl0008cjqz5qy75yh5', 'Apex Climate Systems', 'Austin, TX', 'Stefan Brandt', 'cmwteddc40000cjqzxc3egm92');
INSERT INTO public."Subcontractor" VALUES ('cmwteddjo000ccjqzexpr5rnk', 'Vanguard Hydronics', 'Denver, CO', 'Katrin Loose', 'cmwteddc40000cjqzxc3egm92');
INSERT INTO public."Subcontractor" VALUES ('cmwteddjo000acjqzjwgvno0f', 'Nordic Heat Partners', 'Boston, MA', 'Mehmet Yilmaz', 'cmwteddc40000cjqzxc3egm92');
INSERT INTO public."Subcontractor" VALUES ('cmwteddjo000ecjqz5sp1vld0', 'Summit Mechanical', 'Seattle, WA', 'Andrea Pohl', 'cmwteddc40000cjqzxc3egm92');


--
-- Data for Name: Job; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public."Job" VALUES ('cmwteddjx000scjqz48r73rm2', 'FF-AU-1001', 'COMMISSION', 'CLOSED', '2026-04-08 00:00:00', 'T. Wagner', 'cmwteddc40000cjqzxc3egm92', 'cmwteddjr000icjqz6bfb6s12', 'cmwteddjl0008cjqz5qy75yh5', NULL, '2026-11-23 15:05:02.686', '2026-11-23 15:05:02.686', '2026-04-08 00:00:00', '2026-04-09 00:00:00');
INSERT INTO public."Job" VALUES ('cmwteddk30010cjqzmviu624f', 'FF-DE-1002', 'INSTALL', 'CLOSED', '2026-04-15 00:00:00', 'T. Wagner', 'cmwteddc40000cjqzxc3egm92', 'cmwteddjr000kcjqzzlglevrh', 'cmwteddjl0008cjqz5qy75yh5', NULL, '2026-11-23 15:05:02.691', '2026-11-23 15:05:02.691', '2026-04-15 00:00:00', '2026-04-16 00:00:00');
INSERT INTO public."Job" VALUES ('cmwteddk50018cjqzc4nkpk31', 'FF-AU-1003', 'COMMISSION', 'VERIFIED', '2026-05-02 00:00:00', 'L. Frey', 'cmwteddc40000cjqzxc3egm92', 'cmwteddju000qcjqz2wxtj32e', 'cmwteddjl0008cjqz5qy75yh5', NULL, '2026-11-23 15:05:02.693', '2026-11-23 15:05:02.693', '2026-05-02 00:00:00', NULL);
INSERT INTO public."Job" VALUES ('cmwteddk6001gcjqzr0kw38h7', 'FF-BO-1004', 'INSTALL', 'CLOSED', '2026-03-20 00:00:00', 'R. Schulz', 'cmwteddc40000cjqzxc3egm92', 'cmwteddjr000mcjqzxmj4fulq', 'cmwteddjo000ccjqzexpr5rnk', 'Condensate drain was missing, pipe insulation incomplete', '2026-11-23 15:05:02.695', '2026-11-23 15:05:02.695', '2026-04-05 00:00:00', '2026-04-06 00:00:00');
INSERT INTO public."Job" VALUES ('cmwteddk9001qcjqz0mfrkfjd', 'FF-SE-1005', 'COMMISSION', 'CLOSED', '2026-04-02 00:00:00', 'R. Schulz', 'cmwteddc40000cjqzxc3egm92', 'cmwteddjr000lcjqzschf6qn0', 'cmwteddjo000ccjqzexpr5rnk', 'System pressure too low during initial visit', '2026-11-23 15:05:02.697', '2026-11-23 15:05:02.697', '2026-04-11 00:00:00', '2026-04-12 00:00:00');
INSERT INTO public."Job" VALUES ('cmwteddka001zcjqzv53tsj6x', 'FF-BO-1006', 'COMMISSION', 'REWORK', '2026-05-10 00:00:00', 'D. Krause', 'cmwteddc40000cjqzxc3egm92', 'cmwteddjr000mcjqzxmj4fulq', 'cmwteddjo000ccjqzexpr5rnk', 'Supply temperature outside target range; control display photo blurred', '2026-11-23 15:05:02.699', '2026-11-23 15:05:02.699', '2026-05-10 00:00:00', NULL);
INSERT INTO public."Job" VALUES ('cmwteddkc0027cjqzqi85t9j9', 'FF-AU-1007', 'INSTALL', 'CLOSED', '2026-04-22 00:00:00', 'K. Arslan', 'cmwteddc40000cjqzxc3egm92', 'cmwteddjr000icjqz6bfb6s12', 'cmwteddjo000acjqzjwgvno0f', NULL, '2026-11-23 15:05:02.701', '2026-11-23 15:05:02.701', '2026-04-22 00:00:00', '2026-04-23 00:00:00');
INSERT INTO public."Job" VALUES ('cmwteddke002fcjqzmvd3dpz6', 'FF-AU-1008', 'COMMISSION', 'CLOSED', '2026-04-29 00:00:00', 'K. Arslan', 'cmwteddc40000cjqzxc3egm92', 'cmwteddju000qcjqz2wxtj32e', 'cmwteddjo000acjqzjwgvno0f', 'Hydraulic balancing not documented', '2026-11-23 15:05:02.703', '2026-11-23 15:05:02.703', '2026-05-06 00:00:00', '2026-05-07 00:00:00');
INSERT INTO public."Job" VALUES ('cmwteddkg002ocjqzbbwqsewc', 'FF-AU-1009', 'SURVEY', 'SUBMITTED', '2026-05-18 00:00:00', 'S. Demir', 'cmwteddc40000cjqzxc3egm92', 'cmwteddjr000icjqz6bfb6s12', 'cmwteddjo000acjqzjwgvno0f', NULL, '2026-11-23 15:05:02.704', '2026-11-23 15:05:02.704', '2026-05-18 00:00:00', NULL);
INSERT INTO public."Job" VALUES ('cmwteddki002vcjqzusef7f6f', 'FF-DE-1010', 'INSTALL', 'CLOSED', '2026-04-25 00:00:00', 'M. Huber', 'cmwteddc40000cjqzxc3egm92', 'cmwteddju000ocjqzi4nipkww', 'cmwteddjo000ecjqz5sp1vld0', NULL, '2026-11-23 15:05:02.706', '2026-11-23 15:05:02.706', '2026-04-25 00:00:00', '2026-04-26 00:00:00');
INSERT INTO public."Job" VALUES ('cmwteddkj0033cjqz7jylbe3i', 'FF-DE-1011', 'COMMISSION', 'VERIFIED', '2026-05-12 00:00:00', 'M. Huber', 'cmwteddc40000cjqzxc3egm92', 'cmwteddju000ocjqzi4nipkww', 'cmwteddjo000ecjqz5sp1vld0', NULL, '2026-11-23 15:05:02.707', '2026-11-23 15:05:02.707', '2026-05-12 00:00:00', NULL);
INSERT INTO public."Job" VALUES ('cmwteddkk003bcjqz6bsnxwe0', 'FF-DE-1012', 'COMMISSION', 'ASSIGNED', '2026-06-03 00:00:00', 'Marcus Weber', 'cmwteddc40000cjqzxc3egm92', 'cmwteddjr000kcjqzzlglevrh', 'cmwteddjl0008cjqz5qy75yh5', NULL, '2026-11-23 15:05:02.709', '2026-11-23 15:05:02.709', NULL, NULL);
INSERT INTO public."Job" VALUES ('cmwteddkm003jcjqzddavjv7w', 'FF-SE-1013', 'INSTALL', 'ASSIGNED', '2026-06-03 00:00:00', 'Marcus Weber', 'cmwteddc40000cjqzxc3egm92', 'cmwteddjr000lcjqzschf6qn0', 'cmwteddjo000ccjqzexpr5rnk', NULL, '2026-11-23 15:05:02.71', '2026-11-23 15:05:02.71', NULL, NULL);
INSERT INTO public."Job" VALUES ('cmwteddkn003rcjqz5iestiwe', 'FF-DE-1014', 'SURVEY', 'ASSIGNED', '2026-06-04 00:00:00', 'Marcus Weber', 'cmwteddc40000cjqzxc3egm92', 'cmwteddju000ocjqzi4nipkww', 'cmwteddjo000ecjqz5sp1vld0', NULL, '2026-11-23 15:05:02.711', '2026-11-23 15:05:02.711', NULL, NULL);


--
-- Data for Name: CheckItem; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public."CheckItem" VALUES ('cmwteddjx000tcjqzxey0u5cm', 'cmwteddjx000scjqz48r73rm2', 'System pressure', 'Anlagendruck', 'READING', true, 'bar', 1, 2, '1.5', NULL, NULL, true, 0);
INSERT INTO public."CheckItem" VALUES ('cmwteddjx000ucjqzfoxg7om0', 'cmwteddjx000scjqz48r73rm2', 'Flow temperature', 'Vorlauftemperatur', 'READING', true, '°C', 30, 55, '42.5', NULL, NULL, true, 1);
INSERT INTO public."CheckItem" VALUES ('cmwteddjy000wcjqz77h8yc04', 'cmwteddjx000scjqz48r73rm2', 'Hydraulic balancing done', 'Hydraulischer Abgleich erfolgt', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 3);
INSERT INTO public."CheckItem" VALUES ('cmwteddjy000xcjqzkz96tu7q', 'cmwteddjx000scjqz48r73rm2', 'Customer handover signed', 'Kundenübergabe unterschrieben', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 4);
INSERT INTO public."CheckItem" VALUES ('cmwteddk30014cjqzyi00lysj', 'cmwteddk30010cjqzmviu624f', 'Pipework insulated', 'Rohrleitungen gedämmt', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 3);
INSERT INTO public."CheckItem" VALUES ('cmwteddk30015cjqzd0goakbr', 'cmwteddk30010cjqzmviu624f', 'Condensate drain connected', 'Kondensatablauf angeschlossen', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 4);
INSERT INTO public."CheckItem" VALUES ('cmwteddk50019cjqzf85i0kk8', 'cmwteddk50018cjqzc4nkpk31', 'System pressure', 'Anlagendruck', 'READING', true, 'bar', 1, 2, '1.5', NULL, NULL, true, 0);
INSERT INTO public."CheckItem" VALUES ('cmwteddk5001acjqza7xc91ex', 'cmwteddk50018cjqzc4nkpk31', 'Flow temperature', 'Vorlauftemperatur', 'READING', true, '°C', 30, 55, '42.5', NULL, NULL, true, 1);
INSERT INTO public."CheckItem" VALUES ('cmwteddk5001ccjqzw7z2bu8a', 'cmwteddk50018cjqzc4nkpk31', 'Hydraulic balancing done', 'Hydraulischer Abgleich erfolgt', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 3);
INSERT INTO public."CheckItem" VALUES ('cmwteddk5001dcjqz97oae6bo', 'cmwteddk50018cjqzc4nkpk31', 'Customer handover signed', 'Kundenübergabe unterschrieben', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 4);
INSERT INTO public."CheckItem" VALUES ('cmwteddk7001kcjqzagknt1nh', 'cmwteddk6001gcjqzr0kw38h7', 'Pipework insulated', 'Rohrleitungen gedämmt', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 3);
INSERT INTO public."CheckItem" VALUES ('cmwteddk7001lcjqzwywt8wob', 'cmwteddk6001gcjqzr0kw38h7', 'Condensate drain connected', 'Kondensatablauf angeschlossen', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 4);
INSERT INTO public."CheckItem" VALUES ('cmwteddk9001rcjqzo3vn5old', 'cmwteddk9001qcjqz0mfrkfjd', 'System pressure', 'Anlagendruck', 'READING', true, 'bar', 1, 2, '1.5', NULL, NULL, true, 0);
INSERT INTO public."CheckItem" VALUES ('cmwteddk9001scjqzrjvt00t8', 'cmwteddk9001qcjqz0mfrkfjd', 'Flow temperature', 'Vorlauftemperatur', 'READING', true, '°C', 30, 55, '42.5', NULL, NULL, true, 1);
INSERT INTO public."CheckItem" VALUES ('cmwteddk9001ucjqzld5ha174', 'cmwteddk9001qcjqz0mfrkfjd', 'Hydraulic balancing done', 'Hydraulischer Abgleich erfolgt', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 3);
INSERT INTO public."CheckItem" VALUES ('cmwteddk9001vcjqz6runt4fe', 'cmwteddk9001qcjqz0mfrkfjd', 'Customer handover signed', 'Kundenübergabe unterschrieben', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 4);
INSERT INTO public."CheckItem" VALUES ('cmwteddka0020cjqz4ltpqe4e', 'cmwteddka001zcjqzv53tsj6x', 'System pressure', 'Anlagendruck', 'READING', true, 'bar', 1, 2, '3', NULL, NULL, true, 0);
INSERT INTO public."CheckItem" VALUES ('cmwteddka0021cjqzo9i5c2dv', 'cmwteddka001zcjqzv53tsj6x', 'Flow temperature', 'Vorlauftemperatur', 'READING', true, '°C', 30, 55, '42.5', NULL, NULL, true, 1);
INSERT INTO public."CheckItem" VALUES ('cmwteddkb0023cjqzcatepd0s', 'cmwteddka001zcjqzv53tsj6x', 'Hydraulic balancing done', 'Hydraulischer Abgleich erfolgt', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 3);
INSERT INTO public."CheckItem" VALUES ('cmwteddkb0024cjqzqwvwxanf', 'cmwteddka001zcjqzv53tsj6x', 'Customer handover signed', 'Kundenübergabe unterschrieben', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 4);
INSERT INTO public."CheckItem" VALUES ('cmwteddkd002bcjqzv9fwzv92', 'cmwteddkc0027cjqzqi85t9j9', 'Pipework insulated', 'Rohrleitungen gedämmt', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 3);
INSERT INTO public."CheckItem" VALUES ('cmwteddkd002ccjqz40h9y7gy', 'cmwteddkc0027cjqzqi85t9j9', 'Condensate drain connected', 'Kondensatablauf angeschlossen', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 4);
INSERT INTO public."CheckItem" VALUES ('cmwteddke002gcjqzugkkzdlg', 'cmwteddke002fcjqzmvd3dpz6', 'System pressure', 'Anlagendruck', 'READING', true, 'bar', 1, 2, '1.5', NULL, NULL, true, 0);
INSERT INTO public."CheckItem" VALUES ('cmwteddke002hcjqzzr601amk', 'cmwteddke002fcjqzmvd3dpz6', 'Flow temperature', 'Vorlauftemperatur', 'READING', true, '°C', 30, 55, '42.5', NULL, NULL, true, 1);
INSERT INTO public."CheckItem" VALUES ('cmwteddke002jcjqzlday6dtt', 'cmwteddke002fcjqzmvd3dpz6', 'Hydraulic balancing done', 'Hydraulischer Abgleich erfolgt', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 3);
INSERT INTO public."CheckItem" VALUES ('cmwteddke002kcjqz902p1mcc', 'cmwteddke002fcjqzmvd3dpz6', 'Customer handover signed', 'Kundenübergabe unterschrieben', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 4);
INSERT INTO public."CheckItem" VALUES ('cmwteddkg002rcjqznt8jqmdx', 'cmwteddkg002ocjqzbbwqsewc', 'Boiler room accessible', 'Heizraum zugänglich', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 2);
INSERT INTO public."CheckItem" VALUES ('cmwteddkg002scjqzry2mvnch', 'cmwteddkg002ocjqzbbwqsewc', 'Flow temperature (existing)', 'Vorlauftemperatur (Bestand)', 'READING', true, '°C', 40, 80, '60', NULL, NULL, true, 3);
INSERT INTO public."CheckItem" VALUES ('cmwteddk30012cjqz6ykcol6u', 'cmwteddk30010cjqzmviu624f', 'Photo: hydraulic connections', 'Foto: Hydraulische Anschlüsse', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddku0042cjqz53f44f02', true, 1);
INSERT INTO public."CheckItem" VALUES ('cmwteddk30013cjqz3fcqgbmv', 'cmwteddk30010cjqzmviu624f', 'Photo: electrical connection', 'Foto: Elektrischer Anschluss', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddkw0044cjqzf5c2twfp', true, 2);
INSERT INTO public."CheckItem" VALUES ('cmwteddk5001bcjqzwazrhucs', 'cmwteddk50018cjqzc4nkpk31', 'Photo: control unit display', 'Foto: Reglerdisplay', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddkx0046cjqzj3nf2ytp', true, 2);
INSERT INTO public."CheckItem" VALUES ('cmwteddk6001hcjqz024du3ek', 'cmwteddk6001gcjqzr0kw38h7', 'Photo: heat pump unit installed', 'Foto: Wärmepumpe installiert', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddkz0048cjqzu76lk1rt', true, 0);
INSERT INTO public."CheckItem" VALUES ('cmwteddk6001icjqzh33djkbr', 'cmwteddk6001gcjqzr0kw38h7', 'Photo: hydraulic connections', 'Foto: Hydraulische Anschlüsse', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddl0004acjqzbejl53zg', true, 1);
INSERT INTO public."CheckItem" VALUES ('cmwteddk7001jcjqzb2pjyuqy', 'cmwteddk6001gcjqzr0kw38h7', 'Photo: electrical connection', 'Foto: Elektrischer Anschluss', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddl1004ccjqzhtz631l4', true, 2);
INSERT INTO public."CheckItem" VALUES ('cmwteddk9001tcjqz0k1nvon5', 'cmwteddk9001qcjqz0mfrkfjd', 'Photo: control unit display', 'Foto: Reglerdisplay', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddl3004ecjqzybs49zmb', true, 2);
INSERT INTO public."CheckItem" VALUES ('cmwteddkc0028cjqze197gmx7', 'cmwteddkc0027cjqzqi85t9j9', 'Photo: heat pump unit installed', 'Foto: Wärmepumpe installiert', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddl5004icjqzwtiqdig8', true, 0);
INSERT INTO public."CheckItem" VALUES ('cmwteddkc0029cjqzir7i67lr', 'cmwteddkc0027cjqzqi85t9j9', 'Photo: hydraulic connections', 'Foto: Hydraulische Anschlüsse', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddl6004kcjqz8hoyth3y', true, 1);
INSERT INTO public."CheckItem" VALUES ('cmwteddkc002acjqzi5m8gz58', 'cmwteddkc0027cjqzqi85t9j9', 'Photo: electrical connection', 'Foto: Elektrischer Anschluss', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddl7004mcjqz9myr1wn0', true, 2);
INSERT INTO public."CheckItem" VALUES ('cmwteddke002icjqz91ntewdi', 'cmwteddke002fcjqzmvd3dpz6', 'Photo: control unit display', 'Foto: Reglerdisplay', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddl8004ocjqzz24nzne1', true, 2);
INSERT INTO public."CheckItem" VALUES ('cmwteddkg002pcjqzl95aui66', 'cmwteddkg002ocjqzbbwqsewc', 'Photo: existing heating system', 'Foto: Bestandsheizung', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddl9004qcjqzqk8zs9v2', true, 0);
INSERT INTO public."CheckItem" VALUES ('cmwteddki002wcjqz2ovvnyw1', 'cmwteddki002vcjqzusef7f6f', 'Photo: heat pump unit installed', 'Foto: Wärmepumpe installiert', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddlc004ucjqz6yqv6yr9', true, 0);
INSERT INTO public."CheckItem" VALUES ('cmwteddki002xcjqzzgshkzoh', 'cmwteddki002vcjqzusef7f6f', 'Photo: hydraulic connections', 'Foto: Hydraulische Anschlüsse', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddld004wcjqzkv7xvz6w', true, 1);
INSERT INTO public."CheckItem" VALUES ('cmwteddki002ycjqz71y1pj2p', 'cmwteddki002vcjqzusef7f6f', 'Photo: electrical connection', 'Foto: Elektrischer Anschluss', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddle004ycjqzgm6ge274', true, 2);
INSERT INTO public."CheckItem" VALUES ('cmwteddki002zcjqzb50nsr1x', 'cmwteddki002vcjqzusef7f6f', 'Pipework insulated', 'Rohrleitungen gedämmt', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 3);
INSERT INTO public."CheckItem" VALUES ('cmwteddki0030cjqzhw36c9iu', 'cmwteddki002vcjqzusef7f6f', 'Condensate drain connected', 'Kondensatablauf angeschlossen', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 4);
INSERT INTO public."CheckItem" VALUES ('cmwteddkj0034cjqz0tqgghsi', 'cmwteddkj0033cjqz7jylbe3i', 'System pressure', 'Anlagendruck', 'READING', true, 'bar', 1, 2, '1.5', NULL, NULL, true, 0);
INSERT INTO public."CheckItem" VALUES ('cmwteddkj0035cjqz2l93426y', 'cmwteddkj0033cjqz7jylbe3i', 'Flow temperature', 'Vorlauftemperatur', 'READING', true, '°C', 30, 55, '42.5', NULL, NULL, true, 1);
INSERT INTO public."CheckItem" VALUES ('cmwteddkj0037cjqzb1vyao6v', 'cmwteddkj0033cjqz7jylbe3i', 'Hydraulic balancing done', 'Hydraulischer Abgleich erfolgt', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 3);
INSERT INTO public."CheckItem" VALUES ('cmwteddkj0038cjqz7bxho0n6', 'cmwteddkj0033cjqz7jylbe3i', 'Customer handover signed', 'Kundenübergabe unterschrieben', 'BOOLEAN', true, NULL, NULL, NULL, 'true', NULL, NULL, true, 4);
INSERT INTO public."CheckItem" VALUES ('cmwteddkk003ccjqzs3wngves', 'cmwteddkk003bcjqz6bsnxwe0', 'System pressure', 'Anlagendruck', 'READING', true, 'bar', 1, 2, NULL, NULL, NULL, false, 0);
INSERT INTO public."CheckItem" VALUES ('cmwteddkk003dcjqzmt0btptj', 'cmwteddkk003bcjqz6bsnxwe0', 'Flow temperature', 'Vorlauftemperatur', 'READING', true, '°C', 30, 55, NULL, NULL, NULL, false, 1);
INSERT INTO public."CheckItem" VALUES ('cmwteddkk003ecjqzs3sywvpm', 'cmwteddkk003bcjqz6bsnxwe0', 'Photo: control unit display', 'Foto: Reglerdisplay', 'PHOTO', true, NULL, NULL, NULL, NULL, NULL, NULL, false, 2);
INSERT INTO public."CheckItem" VALUES ('cmwteddkk003fcjqztqqn3upc', 'cmwteddkk003bcjqz6bsnxwe0', 'Hydraulic balancing done', 'Hydraulischer Abgleich erfolgt', 'BOOLEAN', true, NULL, NULL, NULL, NULL, NULL, NULL, false, 3);
INSERT INTO public."CheckItem" VALUES ('cmwteddkk003gcjqzvsib645g', 'cmwteddkk003bcjqz6bsnxwe0', 'Customer handover signed', 'Kundenübergabe unterschrieben', 'BOOLEAN', true, NULL, NULL, NULL, NULL, NULL, NULL, false, 4);
INSERT INTO public."CheckItem" VALUES ('cmwteddkm003mcjqzspy72fpm', 'cmwteddkm003jcjqzddavjv7w', 'Photo: electrical connection', 'Foto: Elektrischer Anschluss', 'PHOTO', true, NULL, NULL, NULL, NULL, NULL, NULL, false, 2);
INSERT INTO public."CheckItem" VALUES ('cmwteddkm003ncjqz3ozwep2a', 'cmwteddkm003jcjqzddavjv7w', 'Pipework insulated', 'Rohrleitungen gedämmt', 'BOOLEAN', true, NULL, NULL, NULL, NULL, NULL, NULL, false, 3);
INSERT INTO public."CheckItem" VALUES ('cmwteddkm003ocjqzneq3xhrd', 'cmwteddkm003jcjqzddavjv7w', 'Condensate drain connected', 'Kondensatablauf angeschlossen', 'BOOLEAN', true, NULL, NULL, NULL, NULL, NULL, NULL, false, 4);
INSERT INTO public."CheckItem" VALUES ('cmwteddkn003scjqzf5sqdzsn', 'cmwteddkn003rcjqz5iestiwe', 'Photo: existing heating system', 'Foto: Bestandsheizung', 'PHOTO', true, NULL, NULL, NULL, NULL, NULL, NULL, false, 0);
INSERT INTO public."CheckItem" VALUES ('cmwteddkn003tcjqz9fgjm6ti', 'cmwteddkn003rcjqz5iestiwe', 'Photo: meter / connection point', 'Foto: Zähler / Hausanschluss', 'PHOTO', true, NULL, NULL, NULL, NULL, NULL, NULL, false, 1);
INSERT INTO public."CheckItem" VALUES ('cmwteddkn003ucjqz284eo3zp', 'cmwteddkn003rcjqz5iestiwe', 'Boiler room accessible', 'Heizraum zugänglich', 'BOOLEAN', true, NULL, NULL, NULL, NULL, NULL, NULL, false, 2);
INSERT INTO public."CheckItem" VALUES ('cmwteddkn003vcjqzm4vmnkho', 'cmwteddkn003rcjqz5iestiwe', 'Flow temperature (existing)', 'Vorlauftemperatur (Bestand)', 'READING', true, '°C', 40, 80, NULL, NULL, NULL, false, 3);
INSERT INTO public."CheckItem" VALUES ('cmwteddjx000vcjqz9mrkpgd9', 'cmwteddjx000scjqz48r73rm2', 'Photo: control unit display', 'Foto: Reglerdisplay', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddkp003ycjqzqh0pu9cc', true, 2);
INSERT INTO public."CheckItem" VALUES ('cmwteddk30011cjqze9gy3tts', 'cmwteddk30010cjqzmviu624f', 'Photo: heat pump unit installed', 'Foto: Wärmepumpe installiert', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddkt0040cjqzgwfrys7v', true, 0);
INSERT INTO public."CheckItem" VALUES ('cmwteddkb0022cjqz4x4jaj8c', 'cmwteddka001zcjqzv53tsj6x', 'Photo: control unit display', 'Foto: Reglerdisplay', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddl4004gcjqzqfdp4dqq', true, 2);
INSERT INTO public."CheckItem" VALUES ('cmwteddkg002qcjqz94zcx3uc', 'cmwteddkg002ocjqzbbwqsewc', 'Photo: meter / connection point', 'Foto: Zähler / Hausanschluss', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddla004scjqz6972m0j2', true, 1);
INSERT INTO public."CheckItem" VALUES ('cmwteddkj0036cjqzh5r4u2wb', 'cmwteddkj0033cjqz7jylbe3i', 'Photo: control unit display', 'Foto: Reglerdisplay', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddlf0050cjqzsg5z879s', true, 2);
INSERT INTO public."CheckItem" VALUES ('cmwteddkm003kcjqzeih58n2y', 'cmwteddkm003jcjqzddavjv7w', 'Photo: heat pump unit installed', 'Foto: Wärmepumpe installiert', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddlh0052cjqz36ag7zdl', true, 0);
INSERT INTO public."CheckItem" VALUES ('cmwteddkm003lcjqzsn4655zq', 'cmwteddkm003jcjqzddavjv7w', 'Photo: hydraulic connections', 'Foto: Hydraulische Anschlüsse', 'PHOTO', true, NULL, NULL, NULL, NULL, 'seed://photo-placeholder', 'cmwteddli0054cjqzarmaz2o3', true, 1);


--
-- Data for Name: PhotoAsset; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public."PhotoAsset" VALUES ('cmwteddkp003ycjqzqh0pu9cc', 'cmwteddc40000cjqzxc3egm92', 'cmwteddjx000scjqz48r73rm2', 'cmwteddjx000vcjqz9mrkpgd9', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddjx000scjqz48r73rm2/cmwteddjx000vcjqz9mrkpgd9/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-04-08 00:00:00', '2026-04-08 00:00:00', '2026-11-23 15:05:02.714', '2026-11-23 15:05:02.714');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddkt0040cjqzgwfrys7v', 'cmwteddc40000cjqzxc3egm92', 'cmwteddk30010cjqzmviu624f', 'cmwteddk30011cjqze9gy3tts', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddk30010cjqzmviu624f/cmwteddk30011cjqze9gy3tts/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-04-15 00:00:00', '2026-04-15 00:00:00', '2026-11-23 15:05:02.717', '2026-11-23 15:05:02.717');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddku0042cjqz53f44f02', 'cmwteddc40000cjqzxc3egm92', 'cmwteddk30010cjqzmviu624f', 'cmwteddk30012cjqz6ykcol6u', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddk30010cjqzmviu624f/cmwteddk30012cjqz6ykcol6u/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-04-15 00:00:00', '2026-04-15 00:00:00', '2026-11-23 15:05:02.718', '2026-11-23 15:05:02.718');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddkw0044cjqzf5c2twfp', 'cmwteddc40000cjqzxc3egm92', 'cmwteddk30010cjqzmviu624f', 'cmwteddk30013cjqz3fcqgbmv', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddk30010cjqzmviu624f/cmwteddk30013cjqz3fcqgbmv/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-04-15 00:00:00', '2026-04-15 00:00:00', '2026-11-23 15:05:02.72', '2026-11-23 15:05:02.72');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddkx0046cjqzj3nf2ytp', 'cmwteddc40000cjqzxc3egm92', 'cmwteddk50018cjqzc4nkpk31', 'cmwteddk5001bcjqzwazrhucs', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddk50018cjqzc4nkpk31/cmwteddk5001bcjqzwazrhucs/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-05-02 00:00:00', '2026-05-02 00:00:00', '2026-11-23 15:05:02.722', '2026-11-23 15:05:02.722');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddkz0048cjqzu76lk1rt', 'cmwteddc40000cjqzxc3egm92', 'cmwteddk6001gcjqzr0kw38h7', 'cmwteddk6001hcjqz024du3ek', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddk6001gcjqzr0kw38h7/cmwteddk6001hcjqz024du3ek/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-04-05 00:00:00', '2026-04-05 00:00:00', '2026-11-23 15:05:02.723', '2026-11-23 15:05:02.723');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddl0004acjqzbejl53zg', 'cmwteddc40000cjqzxc3egm92', 'cmwteddk6001gcjqzr0kw38h7', 'cmwteddk6001icjqzh33djkbr', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddk6001gcjqzr0kw38h7/cmwteddk6001icjqzh33djkbr/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-04-05 00:00:00', '2026-04-05 00:00:00', '2026-11-23 15:05:02.725', '2026-11-23 15:05:02.725');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddl1004ccjqzhtz631l4', 'cmwteddc40000cjqzxc3egm92', 'cmwteddk6001gcjqzr0kw38h7', 'cmwteddk7001jcjqzb2pjyuqy', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddk6001gcjqzr0kw38h7/cmwteddk7001jcjqzb2pjyuqy/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-04-05 00:00:00', '2026-04-05 00:00:00', '2026-11-23 15:05:02.726', '2026-11-23 15:05:02.726');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddl3004ecjqzybs49zmb', 'cmwteddc40000cjqzxc3egm92', 'cmwteddk9001qcjqz0mfrkfjd', 'cmwteddk9001tcjqz0k1nvon5', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddk9001qcjqz0mfrkfjd/cmwteddk9001tcjqz0k1nvon5/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-04-11 00:00:00', '2026-04-11 00:00:00', '2026-11-23 15:05:02.727', '2026-11-23 15:05:02.727');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddl4004gcjqzqfdp4dqq', 'cmwteddc40000cjqzxc3egm92', 'cmwteddka001zcjqzv53tsj6x', 'cmwteddkb0022cjqz4x4jaj8c', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddka001zcjqzv53tsj6x/cmwteddkb0022cjqz4x4jaj8c/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'PENDING', '2026-05-10 00:00:00', NULL, '2026-11-23 15:05:02.728', '2026-11-23 15:05:02.728');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddl5004icjqzwtiqdig8', 'cmwteddc40000cjqzxc3egm92', 'cmwteddkc0027cjqzqi85t9j9', 'cmwteddkc0028cjqze197gmx7', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddkc0027cjqzqi85t9j9/cmwteddkc0028cjqze197gmx7/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-04-22 00:00:00', '2026-04-22 00:00:00', '2026-11-23 15:05:02.729', '2026-11-23 15:05:02.729');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddl6004kcjqz8hoyth3y', 'cmwteddc40000cjqzxc3egm92', 'cmwteddkc0027cjqzqi85t9j9', 'cmwteddkc0029cjqzir7i67lr', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddkc0027cjqzqi85t9j9/cmwteddkc0029cjqzir7i67lr/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-04-22 00:00:00', '2026-04-22 00:00:00', '2026-11-23 15:05:02.73', '2026-11-23 15:05:02.73');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddl7004mcjqz9myr1wn0', 'cmwteddc40000cjqzxc3egm92', 'cmwteddkc0027cjqzqi85t9j9', 'cmwteddkc002acjqzi5m8gz58', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddkc0027cjqzqi85t9j9/cmwteddkc002acjqzi5m8gz58/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-04-22 00:00:00', '2026-04-22 00:00:00', '2026-11-23 15:05:02.731', '2026-11-23 15:05:02.731');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddl8004ocjqzz24nzne1', 'cmwteddc40000cjqzxc3egm92', 'cmwteddke002fcjqzmvd3dpz6', 'cmwteddke002icjqz91ntewdi', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddke002fcjqzmvd3dpz6/cmwteddke002icjqz91ntewdi/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-05-06 00:00:00', '2026-05-06 00:00:00', '2026-11-23 15:05:02.732', '2026-11-23 15:05:02.732');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddl9004qcjqzqk8zs9v2', 'cmwteddc40000cjqzxc3egm92', 'cmwteddkg002ocjqzbbwqsewc', 'cmwteddkg002pcjqzl95aui66', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddkg002ocjqzbbwqsewc/cmwteddkg002pcjqzl95aui66/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-05-18 00:00:00', '2026-05-18 00:00:00', '2026-11-23 15:05:02.734', '2026-11-23 15:05:02.734');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddla004scjqz6972m0j2', 'cmwteddc40000cjqzxc3egm92', 'cmwteddkg002ocjqzbbwqsewc', 'cmwteddkg002qcjqz94zcx3uc', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddkg002ocjqzbbwqsewc/cmwteddkg002qcjqz94zcx3uc/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-05-18 00:00:00', '2026-05-18 00:00:00', '2026-11-23 15:05:02.735', '2026-11-23 15:05:02.735');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddlc004ucjqz6yqv6yr9', 'cmwteddc40000cjqzxc3egm92', 'cmwteddki002vcjqzusef7f6f', 'cmwteddki002wcjqz2ovvnyw1', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddki002vcjqzusef7f6f/cmwteddki002wcjqz2ovvnyw1/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-04-25 00:00:00', '2026-04-25 00:00:00', '2026-11-23 15:05:02.736', '2026-11-23 15:05:02.736');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddld004wcjqzkv7xvz6w', 'cmwteddc40000cjqzxc3egm92', 'cmwteddki002vcjqzusef7f6f', 'cmwteddki002xcjqzzgshkzoh', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddki002vcjqzusef7f6f/cmwteddki002xcjqzzgshkzoh/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-04-25 00:00:00', '2026-04-25 00:00:00', '2026-11-23 15:05:02.737', '2026-11-23 15:05:02.737');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddle004ycjqzgm6ge274', 'cmwteddc40000cjqzxc3egm92', 'cmwteddki002vcjqzusef7f6f', 'cmwteddki002ycjqz71y1pj2p', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddki002vcjqzusef7f6f/cmwteddki002ycjqz71y1pj2p/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-04-25 00:00:00', '2026-04-25 00:00:00', '2026-11-23 15:05:02.739', '2026-11-23 15:05:02.739');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddlf0050cjqzsg5z879s', 'cmwteddc40000cjqzxc3egm92', 'cmwteddkj0033cjqz7jylbe3i', 'cmwteddkj0036cjqzh5r4u2wb', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddkj0033cjqz7jylbe3i/cmwteddkj0036cjqzh5r4u2wb/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'CONFIRMED', '2026-05-12 00:00:00', '2026-05-12 00:00:00', '2026-11-23 15:05:02.74', '2026-11-23 15:05:02.74');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddlh0052cjqz36ag7zdl', 'cmwteddc40000cjqzxc3egm92', 'cmwteddkm003jcjqzddavjv7w', 'cmwteddkm003kcjqzeih58n2y', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddkm003jcjqzddavjv7w/cmwteddkm003kcjqzeih58n2y/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'PENDING', '2026-11-23 15:05:02.741', NULL, '2026-11-23 15:05:02.742', '2026-11-23 15:05:02.742');
INSERT INTO public."PhotoAsset" VALUES ('cmwteddli0054cjqzarmaz2o3', 'cmwteddc40000cjqzxc3egm92', 'cmwteddkm003jcjqzddavjv7w', 'cmwteddkm003lcjqzsn4655zq', 'cmwteddjk0006cjqzvt15vfue', 'demo/cmwteddc40000cjqzxc3egm92/cmwteddkm003jcjqzddavjv7w/cmwteddkm003lcjqzsn4655zq/placeholder.jpg', NULL, 'placeholder.jpg', 'image/jpeg', 1024, 800, 600, 'PENDING', '2026-11-23 15:05:02.742', NULL, '2026-11-23 15:05:02.742', '2026-11-23 15:05:02.742');


--
-- Data for Name: RateLimitCounter; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: Session; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: VerificationToken; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: Visit; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public."Visit" VALUES ('cmwteddjy000ycjqzre0bbvcf', 'cmwteddjx000scjqz48r73rm2', '2026-04-08 00:00:00', 'Initial Visit');
INSERT INTO public."Visit" VALUES ('cmwteddk30016cjqzvozsfmji', 'cmwteddk30010cjqzmviu624f', '2026-04-15 00:00:00', 'Initial Visit');
INSERT INTO public."Visit" VALUES ('cmwteddk5001ecjqzas925b7y', 'cmwteddk50018cjqzc4nkpk31', '2026-05-02 00:00:00', 'Initial Visit');
INSERT INTO public."Visit" VALUES ('cmwteddk7001mcjqzl3si0xbu', 'cmwteddk6001gcjqzr0kw38h7', '2026-03-20 00:00:00', 'Initial Visit');
INSERT INTO public."Visit" VALUES ('cmwteddk7001ncjqzha9vcypf', 'cmwteddk6001gcjqzr0kw38h7', '2026-03-28 00:00:00', 'Rework: Install condensate drain');
INSERT INTO public."Visit" VALUES ('cmwteddk7001ocjqzmgwdsq07', 'cmwteddk6001gcjqzr0kw38h7', '2026-04-05 00:00:00', 'Rework: Add pipe insulation');
INSERT INTO public."Visit" VALUES ('cmwteddk9001wcjqzvnozubd6', 'cmwteddk9001qcjqz0mfrkfjd', '2026-04-02 00:00:00', 'Initial Visit');
INSERT INTO public."Visit" VALUES ('cmwteddk9001xcjqzyi0ad3j0', 'cmwteddk9001qcjqz0mfrkfjd', '2026-04-11 00:00:00', 'Rework: Adjust system pressure');
INSERT INTO public."Visit" VALUES ('cmwteddkb0025cjqzc2sl15d1', 'cmwteddka001zcjqzv53tsj6x', '2026-05-10 00:00:00', 'Initial Visit');
INSERT INTO public."Visit" VALUES ('cmwteddkd002dcjqz01aoporr', 'cmwteddkc0027cjqzqi85t9j9', '2026-04-22 00:00:00', 'Initial Visit');
INSERT INTO public."Visit" VALUES ('cmwteddke002lcjqz95ip9226', 'cmwteddke002fcjqzmvd3dpz6', '2026-04-29 00:00:00', 'Initial Visit');
INSERT INTO public."Visit" VALUES ('cmwteddke002mcjqz2wqxezu9', 'cmwteddke002fcjqzmvd3dpz6', '2026-05-06 00:00:00', 'Rework: Document hydraulic balancing');
INSERT INTO public."Visit" VALUES ('cmwteddkg002tcjqzzq3eh1x6', 'cmwteddkg002ocjqzbbwqsewc', '2026-05-18 00:00:00', 'Initial Visit');
INSERT INTO public."Visit" VALUES ('cmwteddki0031cjqzpobs3s7z', 'cmwteddki002vcjqzusef7f6f', '2026-04-25 00:00:00', 'Initial Visit');
INSERT INTO public."Visit" VALUES ('cmwteddkj0039cjqzvwyr3bnp', 'cmwteddkj0033cjqz7jylbe3i', '2026-05-12 00:00:00', 'Initial Visit');
INSERT INTO public."Visit" VALUES ('cmwteddkk003hcjqzn07o4n7y', 'cmwteddkk003bcjqz6bsnxwe0', '2026-06-03 00:00:00', 'Initial Visit');
INSERT INTO public."Visit" VALUES ('cmwteddkm003pcjqzhu83lm48', 'cmwteddkm003jcjqzddavjv7w', '2026-06-03 00:00:00', 'Initial Visit');
INSERT INTO public."Visit" VALUES ('cmwteddkn003wcjqzx6cf487b', 'cmwteddkn003rcjqz5iestiwe', '2026-06-04 00:00:00', 'Initial Visit');


--
-- PostgreSQL database dump complete
--

\unrestrict fWLFqhowA6tu9ixeWXq3wvSyoyMnmBzl5H4pAknFs1lytpccnUl3snWLDUqRoVi

