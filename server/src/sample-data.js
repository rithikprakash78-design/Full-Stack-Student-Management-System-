// demo data, these are not real students
export const courses = [
  { code: 'CSE', name: 'Computer Science and Engineering', years: 4 },
  { code: 'IT', name: 'Information Technology', years: 4 },
  { code: 'ECE', name: 'Electronics and Communication', years: 4 },
  { code: 'MECH', name: 'Mechanical Engineering', years: 4 },
  { code: 'BCA', name: 'Computer Applications', years: 3 },
]

// name, course, year, cgpa, status, admission date
const rows = [
  ['Aarav Menon', 'CSE', 3, 8.72, 'active', '2024-07-15'],
  ['Diya Krishnan', 'CSE', 2, 9.14, 'active', '2025-07-14'],
  ['Kabir Shah', 'IT', 4, 7.65, 'active', '2023-07-17'],
  ['Ananya Iyer', 'ECE', 3, 8.31, 'active', '2024-07-15'],
  ['Rohan Das', 'MECH', 2, 6.94, 'on_leave', '2025-07-14'],
  ['Meera Nair', 'BCA', 1, null, 'active', '2026-07-13'],
  ['Vikram Reddy', 'CSE', 4, 8.05, 'graduated', '2022-07-18'],
  ['Sanjana Hegde', 'IT', 1, null, 'active', '2026-07-13'],
  ['Arjun Pillai', 'CSE', 1, null, 'active', '2026-07-13'],
  ['Nisha Verma', 'ECE', 4, 7.88, 'active', '2023-07-17'],
  ['Imran Khan', 'CSE', 3, 7.42, 'active', '2024-07-15'],
  ['Lakshmi Rao', 'IT', 2, 9.36, 'active', '2025-07-14'],
  ['Dev Patel', 'MECH', 4, 7.1, 'graduated', '2022-07-18'],
  ['Priya Sundar', 'BCA', 3, 8.57, 'active', '2024-07-15'],
  ['Karthik Subramanian', 'ECE', 1, null, 'active', '2026-07-13'],
  ['Fatima Sheikh', 'CSE', 2, 8.9, 'active', '2025-07-14'],
  ['Manoj Yadav', 'MECH', 3, 7.27, 'active', '2024-07-15'],
  ['Tanvi Joshi', 'IT', 3, 8.11, 'on_leave', '2024-07-15'],
  ['Harish Kumar', 'BCA', 2, 7.83, 'active', '2025-07-14'],
  ['Zoya Ali', 'CSE', 4, 9.02, 'active', '2023-07-17'],
  ['Naveen Raj', 'ECE', 2, 6.75, 'active', '2025-07-14'],
  ['Isha Gupta', 'IT', 4, 8.48, 'graduated', '2022-07-18'],
  ['Surya Prakash', 'MECH', 1, null, 'active', '2026-07-13'],
  ['Riya Bose', 'BCA', 1, null, 'active', '2026-07-13'],
]

const perBatch = {}
export const students = rows.map(([name, course, year, cgpa, status, admitted_on], i) => {
  const batch = admitted_on.slice(2, 4) + course
  perBatch[batch] = (perBatch[batch] ?? 0) + 1
  return {
    roll_no: batch + String(perBatch[batch]).padStart(3, '0'),
    name,
    email: name.toLowerCase().replace(' ', '.') + '@example.com',
    phone: '+91 90000 ' + String(10001 + i),
    course,
    year,
    cgpa,
    status,
    admitted_on,
  }
})
