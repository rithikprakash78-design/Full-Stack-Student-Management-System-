# Full Stack Student Management System

Week 4 project of my Full Stack internship. It is a web app where a college admin can manage student and course details.

Live link: https://full-stack-student-management-system-client-ahss.netlify.app

## What it does

- Add, view, edit and delete students
- Add, view, edit and delete courses
- Search by name, roll number, email or phone
- Filter by course, year and status, and sort the table
- Dashboard with total students and course wise count
- Download the student list as CSV
- Admin login, and a demo login which can only view
- Works on mobile also

## Tech stack

- Frontend: React.js, React Router, Vite
- Backend: Node.js, Express.js
- Database: MySQL
- Login: JWT and bcrypt

## How to run

Node.js 22 or above is needed.

```
npm install
npm run dev
```

Open http://localhost:5173

Local login: `admin@example.com` / `admin-local`

MySQL gets downloaded in the first run, so it takes some time. The data is saved in the `.local-mysql` folder. To use your own MySQL, copy `.env.example` to `server/.env`, fill the values and run `npm run db:setup`.

## Testing

```
npm test
```

## Hosting (Netlify + TiDB Cloud)

1. Create a free Starter database in tidbcloud.com
2. Copy `.env.example` to `server/.env` and fill all the values
3. Run `npm run db:setup` to create the tables and demo data
4. Import this repo in Netlify
5. Add `DATABASE_URL`, `DB_SSL` and `JWT_SECRET` in Netlify environment variables and deploy
6. Open `/api/health` in the site, it should show `{"ok":true}`

For Render, use `npm install --include=dev && npm run build` as the build command, `npm start` as the start command, and also add `NODE_ENV=production`.

## API routes

| Method | Route | Use |
| --- | --- | --- |
| POST | /api/auth/login | Admin login |
| POST | /api/auth/demo | Demo login |
| POST | /api/auth/logout | Logout |
| GET | /api/auth/me | Current user |
| GET | /api/stats | Dashboard counts |
| GET, POST | /api/students | List / add students |
| GET, PUT, DELETE | /api/students/:id | View / edit / delete a student |
| GET | /api/students/export.csv | Download CSV |
| GET, POST | /api/courses | List / add courses |
| PUT, DELETE | /api/courses/:id | Edit / delete a course |

## Folder structure

```
client    - React frontend
server    - Express backend, schema.sql and tests
netlify   - to run the backend on Netlify
```

The student details in the demo data are not real.
