#!/usr/bin/env python3
"""Generate 200 student sample records for CSV and Excel."""
import csv, random, os
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter

random.seed(42)

departments = ['CSE', 'ECE', 'ME', 'CE', 'IT', 'EEE']
first_names = [
    'Arjun','Priya','Rahul','Sneha','Vikram','Anjali','Rohit','Divya',
    'Amit','Kavya','Suresh','Pooja','Kiran','Neha','Harish','Swathi',
    'Rajesh','Lakshmi','Venkat','Meera','Aditya','Shreya','Manoj','Ritu',
    'Srinivas','Deepika','Prasad','Ananya','Naveen','Bhavna','Ravi','Simran',
    'Ganesh','Kritika','Siddharth','Pallavi','Kunal','Shweta','Tarun','Megha',
    'Vivek','Tanvi','Ajay','Yamini','Nikhil','Sonal','Sachin','Preeti',
    'Sandeep','Rashmi','Varun','Chitra','Ashok','Nandita','Dinesh','Vinita',
    'Pavan','Sunita','Rajiv','Geetha','Mohan','Saritha','Kishore','Lavanya',
]
last_names = [
    'Sharma','Patel','Reddy','Singh','Kumar','Nair','Rao','Gupta',
    'Joshi','Mehta','Shah','Verma','Iyer','Pillai','Agarwal','Mishra',
    'Pandey','Sinha','Tiwari','Chauhan','Saxena','Dubey','Bose','Das',
    'Chatterjee','Mukherjee','Ghosh','Banerjee','Roy','Sen','Malhotra','Kapoor',
]

def rnd(mn, mx, dec=0):
    v = random.uniform(mn, mx)
    return round(v, dec) if dec else int(round(v))

def pick(lst): return random.choice(lst)

def github_user(fn): return f"{fn.lower()}{rnd(10,999)}"

headers = [
    'name','roll_number','department','year','email',
    'cgpa_average','cgpa_highest','cgpa_lowest','backlogs',
    'github_profile','linkedin_profile',
    'leetcode_problems_solved','codeforces_rating','codechef_rating','gfg_score',
    'project_count','project_teacher_score',
    'patents_granted','patents_failed','publications',
    'extracurricular_score','charity_score','teacher_feedback','verified'
]

students = []
year = 2024
dept_size = 200 // len(departments)  # ~33 each

for di, dept in enumerate(departments):
    count = dept_size + (1 if di < 200 % len(departments) else 0)
    for j in range(1, count + 1):
        idx = di * dept_size + j
        fn = pick(first_names)
        ln = pick(last_names)
        name = f"{fn} {ln}"
        roll = f"{dept}{year}{idx:03d}"

        cgpa_avg = rnd(5.5, 9.8, 2)
        cgpa_high = min(10.0, round(cgpa_avg + rnd(0.2, 1.5, 2), 2))
        cgpa_low  = max(4.0,  round(cgpa_avg - rnd(0.2, 2.0, 2), 2))
        backlogs  = rnd(1,3) if random.random() < 0.15 else 0

        has_leet = random.random() > 0.2
        has_cf   = random.random() > 0.5
        has_cc   = random.random() > 0.4
        has_gfg  = random.random() > 0.3
        has_gh   = random.random() > 0.15

        pat_granted = rnd(1,2) if random.random() < 0.08 else 0
        pat_failed  = rnd(1,1) if random.random() < 0.05 else 0
        pubs        = rnd(1,4) if random.random() < 0.12 else 0

        gh_user = github_user(fn) if has_gh else ''

        students.append({
            'name': name,
            'roll_number': roll,
            'department': dept,
            'year': year,
            'email': f"{fn.lower()}.{ln.lower()}@college.edu",
            'cgpa_average': cgpa_avg,
            'cgpa_highest': cgpa_high,
            'cgpa_lowest':  cgpa_low,
            'backlogs': backlogs,
            'github_profile':   f"https://github.com/{gh_user}" if has_gh else '',
            'linkedin_profile': f"https://linkedin.com/in/{fn.lower()}{ln.lower()}",
            'leetcode_problems_solved': rnd(20,850) if has_leet else 0,
            'codeforces_rating':        rnd(800,2200) if has_cf else 0,
            'codechef_rating':          rnd(1200,2500) if has_cc else 0,
            'gfg_score':               rnd(50,600) if has_gfg else 0,
            'project_count':           rnd(0,8),
            'project_teacher_score':   rnd(3,10,1),
            'patents_granted': pat_granted,
            'patents_failed':  pat_failed,
            'publications':    pubs,
            'extracurricular_score': rnd(0,10,1),
            'charity_score':         rnd(0,10,1),
            'teacher_feedback':      rnd(4,10,1),
            'verified': random.random() < 0.3,
        })

out_dir = os.path.join(os.path.dirname(__file__), '..', 'sample-data')
os.makedirs(out_dir, exist_ok=True)

# ── CSV ────────────────────────────────────────────────────
csv_path = os.path.join(out_dir, 'sample_students_200.csv')
with open(csv_path, 'w', newline='', encoding='utf-8') as f:
    writer = csv.DictWriter(f, fieldnames=headers)
    writer.writeheader()
    writer.writerows(students)
print(f"✅ CSV  → {csv_path}")

# ── Excel ──────────────────────────────────────────────────
xlsx_path = os.path.join(out_dir, 'sample_students_200.xlsx')
wb = Workbook()
ws = wb.active
ws.title = "Students"

# Header row styling
hdr_fill = PatternFill("solid", fgColor="1C2030")
hdr_font = Font(bold=True, color="F5A623", size=10)
for ci, h in enumerate(headers, 1):
    cell = ws.cell(row=1, column=ci, value=h)
    cell.font = hdr_font
    cell.fill = hdr_fill
    cell.alignment = Alignment(horizontal='center')

# Data rows with alternating background
fill_a = PatternFill("solid", fgColor="141720")
fill_b = PatternFill("solid", fgColor="0D0F14")
data_font = Font(color="E8ECF0", size=9)

for ri, s in enumerate(students, 2):
    row_fill = fill_a if ri % 2 == 0 else fill_b
    for ci, h in enumerate(headers, 1):
        val = s[h]
        if isinstance(val, bool): val = 'Yes' if val else 'No'
        cell = ws.cell(row=ri, column=ci, value=val)
        cell.font = data_font
        cell.fill = row_fill

# Column widths
col_widths = {
    'name':18,'roll_number':14,'department':10,'year':6,'email':28,
    'cgpa_average':12,'cgpa_highest':14,'cgpa_lowest':12,'backlogs':9,
    'github_profile':30,'linkedin_profile':30,
    'leetcode_problems_solved':20,'codeforces_rating':16,'codechef_rating':14,'gfg_score':10,
    'project_count':12,'project_teacher_score':18,
    'patents_granted':14,'patents_failed':12,'publications':12,
    'extracurricular_score':18,'charity_score':12,'teacher_feedback':14,'verified':9,
}
for ci, h in enumerate(headers, 1):
    ws.column_dimensions[get_column_letter(ci)].width = col_widths.get(h, 12)

ws.freeze_panes = 'A2'

# Summary sheet
ws2 = wb.create_sheet("Summary")
dept_counts = {}
for s in students:
    dept_counts[s['department']] = dept_counts.get(s['department'], 0) + 1

ws2.append(['Department', 'Count'])
for d, c in sorted(dept_counts.items()):
    ws2.append([d, c])
ws2.append([])
ws2.append(['Total Students', len(students)])
ws2.append(['With GitHub', sum(1 for s in students if s['github_profile'])])
ws2.append(['With Patents', sum(1 for s in students if s['patents_granted'] > 0)])
ws2.append(['With Backlogs', sum(1 for s in students if s['backlogs'] > 0)])
ws2.append(['Avg CGPA', round(sum(s['cgpa_average'] for s in students)/len(students), 2)])

wb.save(xlsx_path)
print(f"✅ Excel → {xlsx_path}")

# ── Preview ────────────────────────────────────────────────
print(f"\n📊 Preview (first 5):")
for i, s in enumerate(students[:5], 1):
    print(f"  {i}. {s['name']:<22} [{s['roll_number']}]  CGPA:{s['cgpa_average']}  "
          f"LC:{s['leetcode_problems_solved']}  Patents:{s['patents_granted']}")

print(f"\n📈 Summary:")
print(f"  Total: {len(students)}")
for d,c in sorted(dept_counts.items()):
    print(f"  {d}: {c}")
print(f"  GitHub profiles: {sum(1 for s in students if s['github_profile'])}")
print(f"  Backlogs:        {sum(1 for s in students if s['backlogs'] > 0)}")
print(f"  Patents granted: {sum(1 for s in students if s['patents_granted'] > 0)}")
print(f"  Publications:    {sum(1 for s in students if s['publications'] > 0)}")
print()
