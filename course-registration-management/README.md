# Course Registration Management System (MERN Stack)

A complete, modern, responsive, and production-ready **Course Registration Management System** built with the **MERN Stack** (MongoDB, Express.js, React.js, and Node.js). This system satisfies all functional, architectural, and database requirements for **CASE STUDY 5**.

---

## 🚀 Technology Stack

- **Frontend**: React.js (Vite, React 18, Hooks, Lucide Icons)
- **Backend**: Node.js & Express.js (REST API, MVC Pattern, Modular Routing)
- **Database**: MongoDB (Local or MongoDB Atlas via Mongoose ODM)
- **ODM**: Mongoose (Schemas, Compound Unique Indexes, Atomic Operations)
- **Styling**: Tailwind CSS & Modern Custom Responsive Layouts
- **API Communication**: Axios with central API client and proxy

---

## 📂 Project Structure

```text
course-registration-management/
│
├── backend/
│   ├── config/
│   │   └── db.js                 # Database connection & connection state manager
│   ├── controllers/
│   │   ├── courseController.js     # Add, view, search, update, delete course logic
│   │   └── enrollmentController.js # Student enrollment & registration logic
│   ├── models/
│   │   ├── Course.js             # Mongoose Course schema, validations & indexes
│   │   └── Enrollment.js         # Mongoose Enrollment schema & compound unique index
│   ├── routes/
│   │   ├── courseRoutes.js       # /api/courses router
│   │   └── enrollmentRoutes.js   # /api/enrollments router
│   ├── .env                      # Environment configurations (PORT, MONGODB_URI)
│   ├── package.json              # Backend dependencies and startup scripts
│   └── server.js                 # Express server entry point & middleware setup
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx        # Top navigation header & system status
│   │   │   ├── Sidebar.jsx       # Responsive sidebar with 5 core operations
│   │   │   ├── Notification.jsx  # Dismissible success & error toast alerts
│   │   │   └── ConfirmModal.jsx  # Modal dialog for safe deletion confirmation
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx     # Main dashboard with metrics & quick action cards
│   │   │   ├── AddCourse.jsx     # Course creation form with input validation
│   │   │   ├── ViewCourses.jsx   # Course catalog table with live search & refresh
│   │   │   ├── UpdateCourse.jsx  # Course search by ID & editable details form
│   │   │   ├── DeleteCourse.jsx  # Course search by ID, preview & deletion modal
│   │   │   ├── RegisterCourse.jsx# Student enrollment form with seat management
│   │   │   └── ViewEnrollments.jsx# Directory of student course registrations
│   │   ├── api.js                # Centralized Axios API instance
│   │   ├── App.jsx               # Root application router and layout controller
│   │   ├── App.css               # Application custom utilities and animations
│   │   ├── index.css             # Tailwind base styles and theme definitions
│   │   └── main.jsx              # React DOM mounting entry point
│   ├── index.html                # HTML template with Inter typography
│   ├── package.json              # Frontend dependencies and build scripts
│   ├── postcss.config.js         # PostCSS configuration
│   ├── tailwind.config.js        # Tailwind CSS theme configuration
│   └── vite.config.js            # Vite configuration with API reverse proxy
│
└── README.md                     # Comprehensive setup and documentation guide
```

---

## 🌟 Core Features & Modules

### 1. Main Dashboard
- High-level overview displaying **Total Courses**, **Available Seats**, **Total Enrollments**, and **System Status**.
- Prominent cards for the **Five Main Operations**:
  1. **Add Course**
  2. **View Courses**
  3. **Update Course**
  4. **Delete Course**
  5. **Register for Course**
- Recent courses list with quick action triggers.

### 2. Add Course
- Mandatory fields: `Course ID`, `Course Name`, `Faculty Name`, `Duration`, and `Available Seats`.
- Frontend & backend field validation (non-empty strings, non-negative whole numbers).
- Enforces strict **Course ID uniqueness** in MongoDB.
- Instant success and error banners with auto-reset upon submission.

### 3. View / Search Courses
- Responsive, modern data table displaying:
  - `Course ID`
  - `Course Name`
  - `Faculty Name`
  - `Duration`
  - `Available Seats` (with color-coded badge indicators)
- Live search bar supporting queries by **Course ID** or **Course Name**.
- Instant refresh button to pull the latest state from MongoDB.
- User-friendly empty state notification when no matching courses exist.
- Quick action buttons to Edit, Delete, or Enroll directly from any row.

### 4. Update Course
- Search for any course by its unique **Course ID**.
- Automatically loads existing details into an editable form.
- Allows editing `Course Name`, `Faculty Name`, `Duration`, and `Available Seats`.
- Saves updates in MongoDB with validation and shows an explicit confirmation message.

### 5. Delete Course
- Search for a course by **Course ID** or initiate deletion directly from the catalog table.
- Displays complete course details before deletion so the user can verify.
- Triggers a **Confirmation Dialog Modal** before permanent deletion.
- Handles non-existent Course IDs gracefully with descriptive 404 error messages.

### 6. Student Registration & Enrollment
- Student registration form collecting:
  - `Student ID`
  - `Student Name`
  - `Course Selection`
- Only lists courses with **available seats (`availableSeats > 0`)**.
- **Atomic Seat Decrement**: Uses MongoDB `findOneAndUpdate` with `{ availableSeats: { $gt: 0 } }` to eliminate race conditions and over-enrollment.
- **Duplicate Prevention**: Compound index `{ studentId: 1, courseId: 1 }` prevents the same student from enrolling in the same course more than once.
- View Registered Courses page displaying `Student ID`, `Student Name`, `Course ID`, `Course Name`, and `Registration Date`.

---

## 🗄️ Database Schema & Validation

### Collection 1: `Courses`
| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `courseId` | String | Yes | Unique, Uppercase, Trimmed |
| `courseName` | String | Yes | Trimmed |
| `facultyName` | String | Yes | Trimmed |
| `duration` | String | Yes | Trimmed |
| `availableSeats` | Number | Yes | Min: 0, Integer |
| `createdAt` / `updatedAt` | Date | Auto | Timestamps |

### Collection 2: `Enrollments`
| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `studentId` | String | Yes | Uppercase, Trimmed |
| `studentName` | String | Yes | Trimmed |
| `courseId` | String | Yes | Uppercase, Trimmed |
| `courseName` | String | Yes | Trimmed |
| `enrolledAt` | Date | Auto | Default: `Date.now` |

- **Compound Unique Index**: `{ studentId: 1, courseId: 1 }`

---

## 🔌 REST API Endpoints

| Method | Endpoint | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| **POST** | `/api/courses` | Add a new course | `201 Created`, `400 Bad Request` |
| **GET** | `/api/courses` | Retrieve all courses | `200 OK` |
| **GET** | `/api/courses?search=:query` | Search courses by ID or Name | `200 OK` |
| **GET** | `/api/courses/:courseId` | Retrieve single course by ID | `200 OK`, `404 Not Found` |
| **PUT** | `/api/courses/:courseId` | Update course details | `200 OK`, `400 Bad Request`, `404 Not Found` |
| **DELETE** | `/api/courses/:courseId` | Delete course from MongoDB | `200 OK`, `404 Not Found` |
| **POST** | `/api/enrollments` | Register student with atomic seat decrement | `201 Created`, `400 Bad Request`, `404 Not Found` |
| **GET** | `/api/enrollments/:studentId` | Retrieve all courses for a student | `200 OK` |
| **GET** | `/api/enrollments` | Retrieve all student registrations | `200 OK` |
| **GET** | `/api/health` | Health check route | `200 OK` |

---

## ⚙️ Installation & Running the System

### Prerequisites
- [Node.js](https://nodejs.org/) (v16 or higher)
- [MongoDB](https://www.mongodb.com/) (Optional: works with local MongoDB daemon, MongoDB Atlas, or automatically utilizes the built-in in-memory fallback if no external server is running)

### Step 1: Clone or Navigate to the Project
```bash
cd course-registration-management
```

### Step 2: Configure & Start the Backend
```bash
cd backend
npm install
```

Verify or modify `backend/.env`:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/course_registration_db
NODE_ENV=development
```

Start the backend server:
```bash
npm start
```
*The backend runs at `http://localhost:5000`.*

### Step 3: Configure & Start the Frontend
In a new terminal window:
```bash
cd course-registration-management/frontend
npm install
npm run dev
```
*The React application will be available at `http://localhost:3000`.*

---

## 🧪 Verification & Testing
The system has been verified across all core requirements:
- ✅ **Add Course**: Verified field validation and uniqueness constraints.
- ✅ **View & Search**: Verified real-time search by ID/Name and empty state handling.
- ✅ **Update Course**: Verified ID lookup, pre-fill form, and MongoDB persistence.
- ✅ **Delete Course**: Verified modal confirmation dialog and 404 handling.
- ✅ **Enrollment & Seat Safety**: Verified atomic decrement of available seats and duplicate enrollment blocking.
