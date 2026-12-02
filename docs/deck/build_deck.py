#!/usr/bin/env python3
"""Builds the Entoire ERP overview deck (a XyraTech product).

Run:  python3 docs/deck/build_deck.py
Out:  docs/deck/Entoire-ERP-Overview.pptx

Scope notes (per the brief):
  * No slides for the Security, Library or other support-staff sign-ins.
  * No "centralized engine" narrative.
  * Each school keeps its own name and logo; rights sit with XyraTech.
"""

import os

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Inches, Pt

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "assets")
LOGO = os.path.join(ASSETS, "xyratech-logo.png")
OUT = os.path.join(HERE, "Entoire-ERP-Overview.pptx")

# --------------------------------------------------------------------------
# Design tokens
# --------------------------------------------------------------------------
INK = RGBColor(0x0A, 0x12, 0x1E)
SLATE = RGBColor(0x16, 0x22, 0x31)
STEEL = RGBColor(0x3A, 0x4A, 0x5C)
MUTED = RGBColor(0x63, 0x74, 0x84)
LINE = RGBColor(0xDF, 0xE6, 0xE4)
PAPER = RGBColor(0xF6, 0xF8, 0xF7)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
EMERALD = RGBColor(0x0F, 0x9D, 0x6E)
DEEP = RGBColor(0x05, 0x6B, 0x4B)
MINT = RGBColor(0x6E, 0xDB, 0xAA)
SAND = RGBColor(0xE9, 0xE2, 0xD3)

HEAD = "Arial"
BODY = "Arial"

W = Inches(13.333)
H = Inches(7.5)
M = Inches(0.9)          # left margin
CW = Inches(11.533)      # content width

prs = Presentation()
prs.slide_width = W
prs.slide_height = H
BLANK = prs.slide_layouts[6]


# --------------------------------------------------------------------------
# Low level helpers
# --------------------------------------------------------------------------
def slide():
    return prs.slides.add_slide(BLANK)


def rect(s, x, y, w, h, fill=None, line=None, radius=None, shape=MSO_SHAPE.RECTANGLE):
    shp = s.shapes.add_shape(shape, x, y, w, h)
    shp.shadow.inherit = False
    if radius is not None and shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        shp.adjustments[0] = radius
    if fill is None:
        shp.fill.background()
    else:
        shp.fill.solid()
        shp.fill.fore_color.rgb = fill
    if line is None:
        shp.line.fill.background()
    else:
        shp.line.color.rgb = line
        shp.line.width = Pt(1)
    shp.text_frame.word_wrap = True
    return shp


def alpha(shp, pct):
    """Apply transparency (0-100 = opacity percent) to a solid-filled shape."""
    solid = shp._element.spPr.find(qn("a:solidFill"))
    if solid is None or len(solid) == 0:
        return
    clr = solid[0]
    el = clr.makeelement(qn("a:alpha"), {"val": str(int(pct * 1000))})
    clr.append(el)


def letter_spacing(run, hundredths):
    run.font.size = run.font.size  # ensure rPr exists
    run.font._rPr.set("spc", str(hundredths))


def textbox(s, x, y, w, h, anchor=MSO_ANCHOR.TOP):
    tb = s.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    return tf


def par(tf, txt, first=False, size=13, color=MUTED, bold=False, font=BODY,
        before=0, after=6, line=1.28, align=PP_ALIGN.LEFT, caps=False,
        spacing=None, bullet=False, indent=0.24):
    p = tf.paragraphs[0] if first else tf.add_paragraph()
    p.alignment = align
    p.space_before = Pt(before)
    p.space_after = Pt(after)
    p.line_spacing = line
    r = p.add_run()
    r.text = txt.strip() if caps else txt
    r.font.size = Pt(size)
    r.font.bold = bold
    if font:
        r.font.name = font
    r.font.color.rgb = color
    if caps:
        r.font._rPr.set("cap", "all")
    if spacing:
        letter_spacing(r, spacing)
    if bullet:
        pPr = p._p.get_or_add_pPr()
        pPr.set("marL", str(int(Inches(indent))))
        pPr.set("indent", str(int(-Inches(indent))))
        pPr.append(pPr.makeelement(qn("a:buFont"), {"typeface": "Arial"}))
        pPr.append(pPr.makeelement(qn("a:buChar"), {"char": "\u2022"}))
    return p


def kicker(s, txt, x=M, y=Inches(0.52), color=EMERALD):
    tf = textbox(s, x, y, Inches(9), Inches(0.24))
    par(tf, txt, first=True, size=10.5, color=color, bold=True, caps=True,
        spacing=180, after=0)
    return tf


def heading(s, txt, size=31, y=Inches(0.83), w=CW, color=INK, x=M):
    tf = textbox(s, x, y, w, Inches(1.0))
    par(tf, txt, first=True, size=size, color=color, bold=True, line=1.06, after=0)
    return tf


def rule(s, x=M, y=Inches(1.62), w=Inches(1.1), color=EMERALD):
    return rect(s, x, y, w, Inches(0.035), fill=color)


def footer(s, dark=False):
    idx = len(prs.slides._sldIdLst)
    c = RGBColor(0x8A, 0x99, 0xA6) if dark else RGBColor(0x9A, 0xA7, 0xB2)
    s.shapes.add_picture(LOGO, M, Inches(6.98), width=Inches(0.19), height=Inches(0.19))
    tf = textbox(s, M + Inches(0.28), Inches(6.96), Inches(6), Inches(0.24))
    par(tf, "Entoire ERP  \u00b7  School Operations Platform  \u00b7  "
            "\u00a9 2026 XyraTech", first=True,
        size=9, color=c, after=0, spacing=30)
    tf2 = textbox(s, W - M - Inches(1.0), Inches(6.96), Inches(1.0), Inches(0.24))
    par(tf2, f"{idx:02d}", first=True, size=9, color=c, align=PP_ALIGN.RIGHT,
        after=0, bold=True)


def notes(s, txt):
    # Note: python-pptx's default notesMaster/notesSlide template causes Apple Keynote
    # to reject the .pptx with "The file format is invalid."
    pass


def bullets(s, items, x, y, w, size=14.5, gap=13, color=STEEL, line=1.32):
    tf = textbox(s, x, y, w, Inches(4.6))
    for i, item in enumerate(items):
        if isinstance(item, tuple):
            head, body = item
            p = par(tf, head, first=(i == 0), size=size, color=INK, bold=True,
                    after=2, bullet=True, before=0 if i == 0 else gap)
            par(tf, body, size=12.5, color=MUTED, after=0, indent=0.24, line=line)
        else:
            par(tf, item, first=(i == 0), size=size, color=color,
                after=0 if i == len(items) - 1 else gap, bullet=True,
                line=line, before=0)
    return tf


def panel(s, x, y, w, h, title, rows, accent=EMERALD, head_size=11):
    card = rect(s, x, y, w, h, fill=WHITE, line=LINE,
                radius=0.045, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    rect(s, x, y + Inches(0.02), Inches(0.045), h - Inches(0.04), fill=accent)
    tf = textbox(s, x + Inches(0.38), y + Inches(0.34), w - Inches(0.72),
                 Inches(0.3))
    par(tf, title, first=True, size=head_size, color=EMERALD, bold=True,
        caps=True, spacing=140, after=0)
    body = textbox(s, x + Inches(0.38), y + Inches(0.78), w - Inches(0.72),
                   h - Inches(0.85))
    for i, row in enumerate(rows):
        par(body, row, first=(i == 0), size=11.5, color=STEEL, bullet=True,
            after=0 if i == len(rows) - 1 else 9, before=0, line=1.24,
            indent=0.2)
    return card


# --------------------------------------------------------------------------
# 01 - Title
# --------------------------------------------------------------------------
s = slide()
s.shapes.add_picture(os.path.join(ASSETS, "hero.jpg"), 0, 0, width=W, height=H)
veil = rect(s, 0, 0, W, H, fill=INK)
alpha(veil, 52)

s.shapes.add_picture(LOGO, M, Inches(1.12), width=Inches(0.62), height=Inches(0.62))
tf = textbox(s, M + Inches(0.78), Inches(1.22), Inches(7.5), Inches(0.45))
par(tf, "ENTOIRE ERP  \u00b7  A XYRATECH PRODUCT", first=True, size=11,
    color=MINT, bold=True, caps=True, spacing=200, after=0)

tf = textbox(s, M, Inches(2.05), Inches(9.2), Inches(2.2))
par(tf, "Entoire ERP", first=True, size=52, color=WHITE, bold=True,
    line=1.05, after=8)
par(tf, "Run the whole school on one system.", size=25, color=MINT,
    line=1.15, after=0)

rule(s, M, Inches(4.75), Inches(1.6), MINT)

tf = textbox(s, M, Inches(5.05), Inches(8.2), Inches(1.2))
par(tf, "Staff workspaces, a family portal and an operator console \u2014 one "
        "role-aware platform, from admissions to the final payroll approval.",
    first=True, size=14, color=RGBColor(0xC5, 0xD3, 0xD9), line=1.42, after=0)

tf = textbox(s, M, Inches(6.62), Inches(5.6), Inches(0.3))
par(tf, "Product overview  \u00b7  2026", first=True, size=10,
    color=RGBColor(0x8C, 0x9E, 0xAB), caps=True, spacing=160, after=0)
tf = textbox(s, W - M - Inches(4.6), Inches(6.62), Inches(4.6), Inches(0.3))
par(tf, "\u00a9 2026 XyraTech. All rights reserved.", first=True, size=10,
    color=RGBColor(0x8C, 0x9E, 0xAB), align=PP_ALIGN.RIGHT, after=0, spacing=60)
notes(s, "Entoire ERP: a single platform for every school role. The story of the "
         "deck is scope \u2014 who uses the system, what they approve, and how the "
         "boundaries are enforced.")

# --------------------------------------------------------------------------
# 02 - Problem
# --------------------------------------------------------------------------
s = slide()
s.background.fill.solid()
s.background.fill.fore_color.rgb = PAPER
kicker(s, "The starting point")
heading(s, "A school run on disconnected tools")
rule(s)

cards = [
    ("01", "Data in silos",
     "Attendance lives in one register, marks in a spreadsheet, payroll in a "
     "file that only accounts can open."),
    ("02", "Approvals in chat",
     "Leave, fee concessions and salary sign-off happen in messages, with no "
     "record of who approved what."),
    ("03", "Families in the dark",
     "Parents call the office for attendance, results and dues that they "
     "should be able to see themselves."),
    ("04", "Every campus restarts",
     "A second school means a second disconnected setup, not one growing "
     "platform."),
]
cw = Inches(2.68)
gap = Inches(0.3)
cy = Inches(2.05)
for i, (num, head, body) in enumerate(cards):
    x = M + i * (cw + gap)
    rect(s, x, cy, cw, Inches(3.35), fill=WHITE, line=LINE, radius=0.05,
         shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    tf = textbox(s, x + Inches(0.3), cy + Inches(0.34), Inches(1), Inches(0.3))
    par(tf, num, first=True, size=11, color=EMERALD, bold=True, spacing=100,
        after=0)
    tf = textbox(s, x + Inches(0.3), cy + Inches(0.78), cw - Inches(0.6),
                 Inches(1.0))
    par(tf, head, first=True, size=16.5, color=INK, bold=True, line=1.15, after=0)
    tf = textbox(s, x + Inches(0.3), cy + Inches(1.68), cw - Inches(0.6),
                 Inches(1.5))
    par(tf, body, first=True, size=11.5, color=MUTED, line=1.34, after=0)

band = rect(s, M, Inches(5.78), CW, Inches(0.78), fill=SLATE, radius=0.09,
            shape=MSO_SHAPE.ROUNDED_RECTANGLE)
tf = textbox(s, M + Inches(0.42), Inches(5.78), CW - Inches(0.84),
             Inches(0.78), anchor=MSO_ANCHOR.MIDDLE)
p = tf.paragraphs[0]
p.alignment = PP_ALIGN.LEFT
for txt, col, bold in [("The answer is not more tools. ", RGBColor(0xC9, 0xD6, 0xDC), False),
                       ("It is one platform with one set of rules.", MINT, True)]:
    r = p.add_run()
    r.text = txt
    r.font.size = Pt(14)
    r.font.name = BODY
    r.font.bold = bold
    r.font.color.rgb = col
footer(s)
notes(s, "Frame the pain in the school's language: registers, spreadsheets, "
         "WhatsApp approvals, phone calls from parents.")

# --------------------------------------------------------------------------
# 03 - Platform at a glance
# --------------------------------------------------------------------------
s = slide()
s.background.fill.solid()
s.background.fill.fore_color.rgb = PAPER
kicker(s, "Platform overview")
heading(s, "One platform, three surfaces")
rule(s)

cols = [
    ("Staff workspace", "Principal, HOD, teacher and administrative staff",
     ["Leadership and approvals", "Department review", "Daily teaching",
      "Admissions, fees, HR, payroll"], True),
    ("Family portal", "Parents and students",
     ["Attendance and homework", "Exams and results", "Fees and payments",
      "Transport, events, notices"], False),
    ("Operator console", "XyraTech platform team",
     ["Register a school", "Plans and trials", "Administrator invitations",
      "Platform audit trail"], False),
]
cw = Inches(3.66)
gap = Inches(0.28)
for i, (title, who, items, primary) in enumerate(cols):
    x = M + i * (cw + gap)
    top = RGBColor(0x1D, 0x2A, 0x38) if primary else WHITE
    txt = WHITE if primary else INK
    sub = MINT if primary else MUTED
    rect(s, x, Inches(2.0), cw, Inches(3.55), fill=top, line=None if primary else LINE,
         radius=0.05, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    tf = textbox(s, x + Inches(0.34), Inches(2.3), cw - Inches(0.68), Inches(0.9))
    par(tf, title, first=True, size=17, color=txt, bold=True, line=1.1, after=4)
    par(tf, who, size=11, color=sub, line=1.25, after=0)
    tf = textbox(s, x + Inches(0.34), Inches(3.42), cw - Inches(0.68), Inches(1.9))
    for j, it in enumerate(items):
        par(tf, it, first=(j == 0), size=11.5,
            color=RGBColor(0xC9, 0xD6, 0xDC) if primary else STEEL, bullet=True,
            after=0 if j == len(items) - 1 else 8, line=1.2, indent=0.2)

bar = rect(s, M, Inches(5.78), CW, Inches(0.78), fill=WHITE, line=LINE, radius=0.09,
           shape=MSO_SHAPE.ROUNDED_RECTANGLE)
tf = textbox(s, M + Inches(0.42), Inches(5.78), CW - Inches(0.84), Inches(0.78),
             anchor=MSO_ANCHOR.MIDDLE)
par(tf, "Shared underneath: one domain model, one design system, one typed API "
        "client and a single audit trail.", first=True, size=12.5, color=STEEL,
    after=0)
footer(s)
notes(s, "Three surfaces, not three products. Each surface only exposes what its "
         "role is allowed to see.")

# --------------------------------------------------------------------------
# 04 - Tenancy
# --------------------------------------------------------------------------
s = slide()
s.background.fill.solid()
s.background.fill.fore_color.rgb = PAPER
kicker(s, "Tenancy")
heading(s, "Every school keeps its own name and logo")
tf = textbox(s, M, Inches(1.5), Inches(7.7), Inches(0.32))
par(tf, "One deployment, many schools \u2014 each one enters through its own "
        "front door.", first=True, size=13, color=MUTED, after=0)
rule(s, M, Inches(1.98), Inches(1.1))

tenant_items = [
    ("Its own identity",
     "Name, short code, registration details and logo belong to the school "
     "record, so nothing about one campus is baked into the product."),
    ("Its own front door",
     "Sign-in screens show that school's name and logo, read from its own "
     "public branding while the school is active or activating."),
    ("Its own records",
     "Every request, every row and every audit entry is scoped to one school; "
     "another campus is refused, not merely hidden."),
    ("Its own plan and year",
     "Plan, student and staff limits and the academic-year label are set when "
     "that school is registered."),
]
bullets(s, tenant_items, M, Inches(2.32), Inches(6.5), size=13.5, gap=11)

# two branded school cards, same platform
chip_y = Inches(2.05)
for i, (mono, name, meta, accent) in enumerate([
    ("GV", "Green Valley Public School", "GVPS \u00b7 PREMIUM \u00b7 ACTIVE", EMERALD),
    ("SX", "St. Xavier's Matriculation", "SXM \u00b7 STANDARD \u00b7 TRIAL", SLATE),
]):
    x = Inches(7.75) + i * Inches(2.42)
    rect(s, x, chip_y, Inches(2.26), Inches(1.28), fill=WHITE, line=LINE,
         radius=0.06, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    tile = rect(s, x + Inches(0.22), chip_y + Inches(0.22), Inches(0.44),
                Inches(0.44), fill=accent, radius=0.2,
                shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    tf = tile.text_frame
    tf.margin_left = tf.margin_right = 0
    tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    par(tf, mono, first=True, size=11.5, color=WHITE, bold=True,
        align=PP_ALIGN.CENTER, after=0, line=1.0)
    tf = textbox(s, x + Inches(0.76), chip_y + Inches(0.2), Inches(1.32),
                 Inches(0.6))
    par(tf, name, first=True, size=9.5, color=INK, bold=True, line=1.14, after=0)
    tf = textbox(s, x + Inches(0.22), chip_y + Inches(0.92), Inches(2.0),
                 Inches(0.24))
    par(tf, meta, first=True, size=8, color=MUTED, caps=True, spacing=40, after=0)

panel(s, Inches(7.75), Inches(3.62), Inches(4.68), Inches(2.72),
      "Stored per school, not per product",
      ["Display name and unique short code",
       "Logo and custom branding",
       "Plan, student and staff limits",
       "Status: provisioning, active, suspended",
       "Academic-year label and default language"])
footer(s)
notes(s, "Same software, different front door: the school's own name and logo "
         "appear where that school's people sign in, while the records, plans and "
         "audit trail stay scoped to that school. Rights in the product stay with "
         "XyraTech.")

# --------------------------------------------------------------------------
# 05 - Workspace matrix
# --------------------------------------------------------------------------
s = slide()
s.background.fill.solid()
s.background.fill.fore_color.rgb = PAPER
kicker(s, "Role architecture")
heading(s, "One sign-in, five staff workspaces")
rule(s)

rows = [
    ("Principal", "School-wide authority",
     "Approvals, academic oversight, payroll verification"),
    ("Management", "Correspondent / trustee",
     "Final monthly payroll approval, financial-year summaries"),
    ("Head of Department", "One department",
     "Department review plus a full personal teaching workspace"),
    ("Teacher", "Own classes",
     "Attendance, homework, marks entry, lesson plans, parent contact"),
    ("Administrative staff", "By designation",
     "Admissions, fees, HR and payroll \u2014 split by permission flag"),
]
widths = [Inches(2.85), Inches(2.75), Inches(5.93)]
tbl_x, tbl_y = M, Inches(1.98)
gt = s.shapes.add_table(len(rows) + 1, 3, tbl_x, tbl_y, sum(widths, Emu(0)),
                        Inches(0.55) + Inches(0.74) * len(rows))
table = gt.table
table.first_row = True
table.horz_banding = False
for i, wd in enumerate(widths):
    table.columns[i].width = wd
table.rows[0].height = Inches(0.55)
for i in range(1, len(rows) + 1):
    table.rows[i].height = Inches(0.74)

headers = ["Workspace", "Who signs in", "Scope of the workspace"]
for c, (hd, wd) in enumerate(zip(headers, widths)):
    cell = table.cell(0, c)
    cell.fill.solid()
    cell.fill.fore_color.rgb = SLATE
    cell.margin_left = Inches(0.24)
    cell.margin_top = Inches(0.08)
    cell.margin_bottom = Inches(0.08)
    cell.vertical_anchor = MSO_ANCHOR.MIDDLE
    tf = cell.text_frame
    tf.word_wrap = True
    par(tf, hd, first=True, size=10, color=MINT, bold=True, caps=True,
        spacing=140, after=0)

for r, (role, who, scope) in enumerate(rows, start=1):
    for c, val in enumerate((role, who, scope)):
        cell = table.cell(r, c)
        cell.fill.solid()
        cell.fill.fore_color.rgb = WHITE if r % 2 else RGBColor(0xEF, 0xF3, 0xF1)
        cell.margin_left = Inches(0.24)
        cell.margin_top = Inches(0.06)
        cell.margin_bottom = Inches(0.06)
        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
        tf = cell.text_frame
        tf.word_wrap = True
        par(tf, val, first=True, size=11.5 if c != 0 else 13,
            color=INK if c == 0 else (MUTED if c == 1 else STEEL),
            bold=(c == 0), line=1.22, after=0)

tf = textbox(s, M, Inches(6.35), CW, Inches(0.4))
par(tf, "Selected at sign-in and verified on the server for every request \u2014 the "
        "browser never supplies its own role.", first=True, size=10.5, color=MUTED,
    after=0)
footer(s)
notes(s, "Five staff roles, one gateway. Each role lands in a different workspace "
         "with a different scope; role selection is checked server-side.")

# --------------------------------------------------------------------------
# 06-10 - Role workspaces
# --------------------------------------------------------------------------
role_slides = [
    dict(
        idx=5, eye="Workspace 01", title="Principal",
        sub="Leadership, supervision and the final academic word.",
        items=[
            ("School-wide dashboard",
             "Academics, staff and finance in a single leadership view."),
            ("Approvals hub",
             "Account creation, departmental appointments, academic-year rollover "
             "and large fee concessions queue here first."),
            ("Payroll verification",
             "Checks monthly attendance and allowances before payroll moves to "
             "management."),
            ("Results authorisation",
             "Publishes examination results once the department has signed off."),
            ("Subject teaching, not class-teacher duty",
             "Can teach specific subjects in the same sign-in, while class-teacher "
             "responsibilities stay strictly with faculty."),
        ],
        panel=("Gated by the principal", [
            "New principal accounts",
            "Head-of-department appointments",
            "Academic year activation",
            "Fee concessions above Rs 5,000",
        ]),
        note="The principal is the supervision layer: nothing sensitive executes "
             "before passing the approvals hub.",
    ),
    dict(
        idx=6, eye="Workspace 02", title="Head of Department",
        sub="Department management and a full classroom load, in one place.",
        items=[
            ("Department scope",
             "Teachers, classes and results limited to the department the HOD "
             "actually manages."),
            ("Marks review",
             "Accepts submitted marks or returns them with a written reason \u2014 "
             "results are never silently overwritten."),
            ("Teaching workspace",
             "The same attendance, homework, marks and communication tools as any "
             "teacher."),
            ("Class-teacher duty",
             "One class-teacher responsibility per academic year."),
            ("Department communication",
             "Notices and messages scoped to the department's own staff and "
             "classes."),
        ],
        panel=("Boundary rules", [
            "Sees only its own department",
            "Cannot be appointed HOD while holding principal authority",
            "Returning marks requires a recorded reason",
        ]),
        note="HODs are the quality gate between the classroom and the principal.",
    ),
    dict(
        idx=7, eye="Workspace 03", title="Teacher",
        sub="The daily loop, minus the paperwork.",
        items=[
            ("Today first",
             "Classes, subject rosters and lesson planning on the landing screen."),
            ("Attendance and homework",
             "Marked in the same workspace the marks will later be entered in."),
            ("Traceable marks",
             "Submit, get a reasoned return, revise and resubmit \u2014 with history."),
            ("Parent communication",
             "Notices and replies logged against the class, not a personal phone."),
            ("Class-teacher workspace",
             "Enabled when assigned, capped at one class per academic year."),
        ],
        panel=("The daily loop", [
            "Take attendance",
            "Assign and evaluate homework",
            "Enter and submit marks",
            "Message parents",
        ]),
        note="Teachers get one screen for the loop they repeat every day.",
    ),
    dict(
        idx=8, eye="Workspace 04", title="Administrative staff",
        sub="One sign-in, capabilities granted by designation.",
        items=[
            ("Designation, not seniority",
             "Office admin, admissions officer, accountant, HR and payroll admin all "
             "share a role but not the same powers."),
            ("Explicit capability flags",
             "Accounts, admissions, fees, HR, payroll preparation, salary payments, "
             "academics and operations are granted individually."),
            ("Fails closed",
             "A missing flag is refused on the server \u2014 no accidental "
             "over-reach, no hidden admin."),
            ("Students, not salaries",
             "Administrative staff work on records; only finance roles touch "
             "disbursement."),
        ],
        panel=("Capability flags", [
            "canManageAccounts",
            "canManageAdmissions",
            "canManageFees",
            "canManageHr",
            "canPreparePayroll",
            "canProcessSalaryPayments",
            "canManageAcademics",
            "canManageOperations",
        ]),
        note="Least privilege is the whole design: the flag list is the job "
             "description.",
    ),
    dict(
        idx=9, eye="Workspace 05", title="Parents and students",
        sub="A separate portal, so the school workspace stays a workplace.",
        items=[
            ("Two perspectives",
             "A parent sees every linked child; a student sees their own record."),
            ("Everyday answers",
             "Attendance, timetable, homework and learning resources without a "
             "phone call."),
            ("Exams and fees",
             "Results as published, dues, payment history and receipts."),
            ("Transport and notices",
             "Route details, school events and announcements."),
            ("Same data, different depth",
             "Fee, medical and disciplinary detail is withheld at the API boundary, "
             "never hidden in the interface."),
        ],
        panel=("Family-facing modules", [
            "Attendance and timetable",
            "Homework and assignments",
            "Examinations and results",
            "Fees and payment history",
            "Transport and events",
        ]),
        note="Families get their own product, on their own domain, with a narrower "
             "projection of the data.",
    ),
]

for rs in role_slides:
    s = slide()
    s.background.fill.solid()
    s.background.fill.fore_color.rgb = PAPER
    kicker(s, rs["eye"])
    heading(s, rs["title"])
    tf = textbox(s, M, Inches(1.5), Inches(7.4), Inches(0.32))
    par(tf, rs["sub"], first=True, size=13, color=MUTED, after=0)
    rule(s, M, Inches(1.98), Inches(1.1))
    bullets(s, rs["items"], M, Inches(2.3), Inches(6.95), size=14, gap=12)
    ph = min(Inches(4.35), Inches(0.98) + Inches(0.38) * len(rs["panel"][1]))
    panel(s, Inches(8.28), Inches(2.05), Inches(4.15), ph,
          rs["panel"][0], rs["panel"][1])
    footer(s)
    notes(s, rs["note"])

# --------------------------------------------------------------------------
# 11 - Language
# --------------------------------------------------------------------------
s = slide()
s.background.fill.solid()
s.background.fill.fore_color.rgb = PAPER
kicker(s, "Accessibility")
heading(s, "English or \u0ba4\u0bae\u0bbf\u0bb4\u0bcd \u2014 one switch, every screen")
tf = textbox(s, M, Inches(1.5), Inches(8.2), Inches(0.32))
par(tf, "The interface speaks the language the person reading it thinks in.",
    first=True, size=13, color=MUTED, after=0)
rule(s, M, Inches(1.98), Inches(1.1))

lang_items = [
    ("A toggle, not a settings page",
     "The selector sits on every sign-in screen and inside both app shells."),
    ("Remembered per device",
     "The choice is stored locally and the page language is updated to match."),
    ("Nothing breaks untranslated",
     "Text is keyed to its English source, so a missing Tamil phrase falls back "
     "to English \u2014 never to a blank label."),
    ("Coverage where it counts",
     "Navigation, roles, sign-in and password reset, validation messages and the "
     "whole family portal."),
    ("One vocabulary, two surfaces",
     "Staff and families read the same language layer, so a label means the same "
     "thing on both sides."),
]
bullets(s, lang_items, M, Inches(2.34), Inches(6.6), size=13.5, gap=9)

# sample cards
sx = Inches(7.75)
rect(s, sx, Inches(2.05), Inches(4.68), Inches(4.3), fill=WHITE, line=LINE,
     radius=0.05, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
tf = textbox(s, sx + Inches(0.38), Inches(2.36), Inches(3.9), Inches(0.3))
par(tf, "Same screen, both languages", first=True, size=10.5, color=EMERALD,
    bold=True, caps=True, spacing=140, after=0)

samples = [
    ("Attendance", "\u0bb5\u0bb0\u0bc1\u0b95\u0bc8\u0baa\u0bcd\u0baa\u0ba4\u0bbf\u0bb5\u0bc1"),
    ("Examinations & Results", "\u0ba4\u0bc7\u0bb0\u0bcd\u0bb5\u0bc1\u0b95\u0bb3\u0bcd & \u0bae\u0bc1\u0b9f\u0bbf\u0bb5\u0bc1\u0b95\u0bb3\u0bcd"),
    ("Fees & Payments", "\u0b95\u0b9f\u0bcd\u0b9f\u0ba3\u0bae\u0bcd & \u0baa\u0ba3\u0bae\u0bcd \u0b9a\u0bc6\u0bb2\u0bc1\u0ba4\u0bcd\u0ba4\u0bb2\u0bcd"),
    ("My Children", "\u0b8e\u0ba9\u0ba4\u0bc1 \u0b95\u0bc1\u0bb4\u0ba8\u0bcd\u0ba4\u0bc8\u0b95\u0bb3\u0bcd"),
    ("Head of Department", "\u0ba4\u0bc1\u0bb1\u0bc8\u0ba4\u0bcd\u0ba4\u0bb2\u0bc8\u0bb5\u0bb0\u0bcd"),
]
row_y = Inches(2.86)
for i, (en, ta) in enumerate(samples):
    y = row_y + i * Inches(0.66)
    tf = textbox(s, sx + Inches(0.38), y, Inches(3.9), Inches(0.28))
    par(tf, en, first=True, size=11, color=MUTED, after=0)
    tf = textbox(s, sx + Inches(0.38), y + Inches(0.24), Inches(3.9), Inches(0.32))
    par(tf, ta, first=True, size=12.5, color=INK, bold=False, font=None, after=0)
    if i < len(samples) - 1:
        rect(s, sx + Inches(0.38), y + Inches(0.58), Inches(3.9), Inches(0.008),
             fill=LINE)
footer(s)
notes(s, "Bilingual by design: English and Tamil share one switch in the header, "
         "and the choice survives a reload. Show the toggle on a sign-in screen and "
         "inside the portal.")

# --------------------------------------------------------------------------
# 12 - Governance
# --------------------------------------------------------------------------
s = slide()
s.background.fill.solid()
s.background.fill.fore_color.rgb = PAPER
kicker(s, "Governance")
heading(s, "Sensitive actions cannot bypass supervision")
rule(s)

gates = [
    ("Principal accounts", "Created only through the approvals hub, never "
                           "self-served."),
    ("HOD appointments", "Queued for the principal, with the role-conflict rule "
                         "enforced."),
    ("Academic year activation", "A scheduled, reviewed switch \u2014 not a toggle "
                                 "in a settings page."),
    ("Fee concessions", "Anything above Rs 5,000 needs explicit sign-off."),
]
cw = Inches(2.68)
gap = Inches(0.3)
for i, (title, body) in enumerate(gates):
    x = M + i * (cw + gap)
    rect(s, x, Inches(2.05), cw, Inches(2.55), fill=WHITE, line=LINE, radius=0.05,
         shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    rect(s, x + Inches(0.3), Inches(2.38), Inches(0.34), Inches(0.06), fill=EMERALD)
    tf = textbox(s, x + Inches(0.3), Inches(2.62), cw - Inches(0.6), Inches(0.9))
    par(tf, title, first=True, size=15, color=INK, bold=True, line=1.15, after=0)
    tf = textbox(s, x + Inches(0.3), Inches(3.42), cw - Inches(0.6), Inches(1.0))
    par(tf, body, first=True, size=11.5, color=MUTED, line=1.32, after=0)

tf = textbox(s, M, Inches(5.0), Inches(7.3), Inches(1.5))
par(tf, "Every decision is attributed", first=True, size=15.5, color=INK,
    bold=True, after=8)
par(tf, "Requests carry the acting user, the decision, the reason and the "
        "timestamp into an immutable school-scoped audit log. Returning marks, "
        "rejecting payroll and overriding a published record all leave a trace.",
    size=12.5, color=MUTED, line=1.4, after=0)

footer(s)
notes(s, "Governance is where ERP projects usually fail: the system must be "
         "stricter than the habit it replaces.")

# --------------------------------------------------------------------------
# 13 - Marks workflow
# --------------------------------------------------------------------------
s = slide()
s.background.fill.solid()
s.background.fill.fore_color.rgb = PAPER
kicker(s, "Examinations")
heading(s, "Marks move forward through a recorded chain")
rule(s)

steps = [
    ("01", "Teacher submits", "Marks entered per subject and submitted as a batch."),
    ("02", "HOD reviews", "Checked inside the department, against the same roster."),
    ("03", "Returned, in writing", "Corrections come with a reason; original entries "
                                   "are never overwritten."),
    ("04", "Resubmitted", "The teacher revises and sends it back up the chain."),
    ("05", "Principal publishes", "Results become visible to families only after "
                                  "authorisation."),
]
gap = Inches(0.18)
cw = (CW - gap * (len(steps) - 1)) / len(steps)
cy = Inches(2.2)
rect(s, M, cy + Inches(1.15), CW, Inches(0.015), fill=LINE)
for i, (num, title, body) in enumerate(steps):
    x = M + i * (cw + gap)
    rect(s, x, cy, cw, Inches(2.35), fill=WHITE, line=LINE, radius=0.06,
         shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    tf = textbox(s, x + Inches(0.24), cy + Inches(0.22), Inches(0.6), Inches(0.3))
    par(tf, num, first=True, size=10.5, color=EMERALD, bold=True, spacing=90,
        after=0)
    tf = textbox(s, x + Inches(0.24), cy + Inches(0.56), cw - Inches(0.48),
                 Inches(0.68))
    par(tf, title, first=True, size=13.5, color=INK, bold=True, line=1.12, after=0)
    tf = textbox(s, x + Inches(0.24), cy + Inches(1.22), cw - Inches(0.48),
                 Inches(1.05))
    par(tf, body, first=True, size=10.5, color=MUTED, line=1.28, after=0)

tf = textbox(s, M, Inches(4.95), Inches(7.6), Inches(1.3))
par(tf, "Why the chain matters", first=True, size=15.5, color=INK, bold=True,
    after=8)
par(tf, "Marks are the most disputed record a school keeps. Because every return "
        "carries a reason and every state change is attributed, a query months "
        "later resolves to a name and a timestamp \u2014 not a recollection.",
    size=12.5, color=MUTED, line=1.4, after=0)
footer(s)
notes(s, "Walk the chain once, left to right. Emphasise that nothing is silently "
         "overwritten.")

# --------------------------------------------------------------------------
# 14 - Payroll
# --------------------------------------------------------------------------
s = slide()
s.background.fill.solid()
s.background.fill.fore_color.rgb = PAPER
kicker(s, "HR and payroll")
heading(s, "Monthly payroll in four controlled stages")
rule(s)

stages = [
    ("Stage 1", "Prepared", "HR / payroll admin builds the monthly batch, adjusts "
                            "allowances and deductions."),
    ("Stage 2", "Reviewed", "The principal verifies attendance and structure, then "
                            "forwards or returns."),
    ("Stage 3", "Approved", "Management holds exclusive final authority \u2014 and "
                            "must state a reason to reject."),
    ("Stage 4", "Paid", "Authorised finance disburses and the payment reference is "
                        "recorded."),
]
gap = Inches(0.22)
cw = (CW - gap * 3) / 4
cy = Inches(2.2)
rect(s, M, cy + Inches(1.28), CW, Inches(0.015), fill=LINE)
for i, (stage, title, body) in enumerate(stages):
    x = M + i * (cw + gap)
    accent = EMERALD if i < 3 else DEEP
    rect(s, x, cy, cw, Inches(2.5), fill=WHITE, line=LINE, radius=0.055,
         shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    rect(s, x + Inches(0.28), cy + Inches(0.28), Inches(0.42), Inches(0.42),
         fill=accent, shape=MSO_SHAPE.OVAL)
    tf = textbox(s, x + Inches(0.28), cy + Inches(0.28), Inches(0.42), Inches(0.42),
                 anchor=MSO_ANCHOR.MIDDLE)
    par(tf, str(i + 1), first=True, size=11, color=WHITE, bold=True,
        align=PP_ALIGN.CENTER, after=0)
    tf = textbox(s, x + Inches(0.28), cy + Inches(0.9), cw - Inches(0.56),
                 Inches(1.5))
    par(tf, stage, first=True, size=9.5, color=MUTED, bold=True, caps=True,
        spacing=120, after=3)
    par(tf, title, size=16, color=INK, bold=True, after=6)
    par(tf, body, size=11, color=MUTED, line=1.3, after=0)

box = rect(s, M, Inches(5.1), CW, Inches(1.25), fill=SLATE, radius=0.075,
           shape=MSO_SHAPE.ROUNDED_RECTANGLE)
tf = textbox(s, M + Inches(0.42), Inches(5.1), Inches(5.3), Inches(1.25),
             anchor=MSO_ANCHOR.MIDDLE)
par(tf, "Disbursement is blocked before approval", first=True, size=13,
    color=MINT, bold=True, after=4)
par(tf, "The payment step refuses to run until management has approved the batch.",
    size=11, color=RGBColor(0xC3, 0xD1, 0xD8), line=1.3, after=0)
tf = textbox(s, M + Inches(6.1), Inches(5.1), Inches(5.0), Inches(1.25),
             anchor=MSO_ANCHOR.MIDDLE)
par(tf, "Salaries stay confidential", first=True, size=13, color=MINT, bold=True,
    after=4)
par(tf, "Every employee sees only their own payslips; another person's salary is "
        "refused by the server.", size=11, color=RGBColor(0xC3, 0xD1, 0xD8),
    line=1.3, after=0)
footer(s)
notes(s, "Four stages, four different people. No single role can prepare, approve "
         "and pay.")

# --------------------------------------------------------------------------
# 15 - Isolation and audit
# --------------------------------------------------------------------------
s = slide()
s.background.fill.solid()
s.background.fill.fore_color.rgb = PAPER
kicker(s, "Security model")
heading(s, "Boundaries are enforced on the server")
rule(s)

items = [
    ("Multi-school isolation",
     "Every request carries a school scope. A lookup from another campus is refused "
     "outright."),
    ("Academic-year isolation",
     "Expired and historical assignments stop granting access the moment the year "
     "rolls over."),
    ("Least privilege",
     "Roles and capability flags are re-checked per request; a missing permission "
     "fails closed."),
    ("Role-scoped data",
     "Fees, confidential notes and contact details are removed at the API boundary, "
     "not hidden in the UI."),
    ("Immutable audit trail",
     "Sign-ins, admissions, payroll, approvals, results and mark returns are "
     "appended, not edited."),
    ("Tenant-aware platform",
     "Each client school is an isolated tenant; the operator console manages "
     "access, not academics."),
]
cw = Inches(3.66)
ch = Inches(1.95)
gapx = Inches(0.28)
gapy = Inches(0.26)
for i, (title, body) in enumerate(items):
    r_, c_ = divmod(i, 3)
    x = M + c_ * (cw + gapx)
    y = Inches(2.0) + r_ * (ch + gapy)
    rect(s, x, y, cw, ch, fill=WHITE, line=LINE, radius=0.055,
         shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    rect(s, x + Inches(0.3), y + Inches(0.3), Inches(0.3), Inches(0.055),
         fill=EMERALD)
    tf = textbox(s, x + Inches(0.3), y + Inches(0.52), cw - Inches(0.6),
                 Inches(0.5))
    par(tf, title, first=True, size=14, color=INK, bold=True, line=1.12, after=0)
    tf = textbox(s, x + Inches(0.3), y + Inches(1.0), cw - Inches(0.6),
                 Inches(0.85))
    par(tf, body, first=True, size=11, color=MUTED, line=1.3, after=0)
footer(s)
notes(s, "The point: these are server rules, so the browser cannot be talked into "
         "ignoring them.")

# --------------------------------------------------------------------------
# 16 - Rollout
# --------------------------------------------------------------------------
s = slide()
s.background.fill.solid()
s.background.fill.fore_color.rgb = PAPER
kicker(s, "Roadmap")
heading(s, "Where the platform stands")
rule(s)

phases = [
    ("Phase 1", "Foundation", "Delivered",
     "Staff workspaces, role-based access, approvals, payroll chain and audit "
     "log.", True),
    ("Phase 2", "Families", "Delivered",
     "Parent and student portal across attendance, work, results, fees and "
     "transport.", True),
    ("Phase 3", "Operator control", "Delivered",
     "Multi-school tenancy, plans and trials, expiring administrator "
     "invitations.", True),
    ("Phase 4", "Institutional fit", "Next",
     "Tenant sign-in for school administrators, school-level membership policies "
     "and billing.", False),
]
gap = Inches(0.22)
cw = (CW - gap * 3) / 4
cy = Inches(2.15)
rect(s, M, cy + Inches(0.16), CW, Inches(0.015), fill=LINE)
for i, (phase, title, state, body, done) in enumerate(phases):
    x = M + i * (cw + gap)
    dot = rect(s, x, cy, Inches(0.34), Inches(0.34),
               fill=EMERALD if done else WHITE,
               line=None if done else EMERALD, shape=MSO_SHAPE.OVAL)
    if done:
        tf = textbox(s, x, cy + Inches(0.03), Inches(0.34), Inches(0.28),
                     anchor=MSO_ANCHOR.MIDDLE)
        par(tf, "\u2713", first=True, size=10, color=WHITE, bold=True,
            align=PP_ALIGN.CENTER, after=0)
    tf = textbox(s, x, cy + Inches(0.62), cw - Inches(0.2), Inches(2.6))
    par(tf, phase, first=True, size=9.5, color=MUTED, bold=True, caps=True,
        spacing=120, after=3)
    par(tf, title, size=16, color=INK, bold=True, after=6)
    p = par(tf, state, size=9.5, color=EMERALD if done else STEEL, bold=True,
            caps=True, spacing=110, after=10)
    par(tf, body, size=11, color=MUTED, line=1.32, after=0)

box = rect(s, M, Inches(5.62), CW, Inches(0.92), fill=WHITE, line=LINE,
           radius=0.08, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
tf = textbox(s, M + Inches(0.42), Inches(5.62), CW - Inches(0.84), Inches(0.92),
             anchor=MSO_ANCHOR.MIDDLE)
p = tf.paragraphs[0]
for txt, bold in [("Recommended next step: ", True),
                  ("connect school sign-in to tenant accounts so a newly invited "
                   "administrator can enter the workspace on day one.", False)]:
    r = p.add_run()
    r.text = txt
    r.font.size = Pt(12.5)
    r.font.name = BODY
    r.font.bold = bold
    r.font.color.rgb = INK if bold else STEEL
footer(s)
notes(s, "Be honest about phase 4: the tenant layer exists, the school sign-in "
         "integration is the next step.")

# --------------------------------------------------------------------------
# 17 - Closing
# --------------------------------------------------------------------------
s = slide()
s.shapes.add_picture(os.path.join(ASSETS, "banner.jpg"), 0, 0, width=W, height=H)
veil = rect(s, 0, 0, W, H, fill=INK)
alpha(veil, 42)

s.shapes.add_picture(LOGO, M, Inches(1.32), width=Inches(0.64), height=Inches(0.64))

tf = textbox(s, M, Inches(2.15), Inches(9.2), Inches(1.0))
par(tf, "Entoire ERP", first=True, size=44, color=WHITE, bold=True, line=1.0,
    after=10)
tf = textbox(s, M, Inches(3.25), Inches(8.2), Inches(1.6))
par(tf, "One platform, one set of rules, every role in the school.",
    first=True, size=20, color=MINT, line=1.3, after=14)
par(tf, "The next conversation is scope: which campus, which modules, which "
        "term.", size=13, color=RGBColor(0xBD, 0xCC, 0xD5), line=1.4, after=0)

rule(s, M, Inches(5.42), Inches(1.6), MINT)

tf = textbox(s, M, Inches(5.7), Inches(8.4), Inches(0.9))
par(tf, "Prepared for the Entoire ERP rollout  \u00b7  a XyraTech product  \u00b7  2026",
    first=True, size=10, color=RGBColor(0x93, 0xA5, 0xB2), caps=True,
    spacing=150, after=0)
tf = textbox(s, M, Inches(6.35), Inches(9.6), Inches(0.3))
par(tf, "\u00a9 2026 XyraTech. All rights reserved. Entoire ERP and its "
        "screens, flows and documentation remain the property of XyraTech.",
    first=True, size=9.5, color=RGBColor(0x8C, 0x9E, 0xAB), after=0)
notes(s, "Close on scope, not features. Ask for the pilot campus and term.")

prs.save(OUT)
print(f"Saved {OUT} with {len(prs.slides._sldIdLst)} slides")
