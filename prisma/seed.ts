import {
  PrismaClient,
  EmployeeType,
  EmployeeStatus,
  Gender,
  SalaryFrequency,
  ShiftStatus,
  ShiftAssignmentStatus,
  AttendanceStatus,
  LeaveRequestStatus,
  OnboardingStatus,
  SkillProficiency,
  DocumentType,
} from "@prisma/client";
import { Decimal } from "@prisma/client/runtime/library";

const prisma = new PrismaClient();

// ─── Helpers ───────────────────────────────────────────────────────

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d;
}

function daysFromNow(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(0, 0, 0, 0);
  return d;
}

function dateAt(date: Date, hours: number, minutes: number = 0): Date {
  const d = new Date(date);
  d.setHours(hours, minutes, 0, 0);
  return d;
}

function hireDate(yearsAgo: number, monthOffset: number = 0): Date {
  const d = new Date();
  d.setFullYear(d.getFullYear() - yearsAgo);
  d.setMonth(d.getMonth() + monthOffset);
  d.setHours(0, 0, 0, 0);
  return d;
}

// ─── Main ──────────────────────────────────────────────────────────

async function main() {
  await prisma.$connect();
  console.log("🔌 Connected to database");

  // ── 1. Clear tables in dependency order ──────────────────────────
  console.log("🗑️  Clearing all tables...");
  await prisma.$transaction([
    prisma.activityLog.deleteMany(),
    prisma.document.deleteMany(),
    prisma.employeeSkill.deleteMany(),
    prisma.onboardingProgress.deleteMany(),
    prisma.onboardingTemplate.deleteMany(),
    prisma.shiftAssignment.deleteMany(),
    prisma.attendance.deleteMany(),
    prisma.leaveRequest.deleteMany(),
    prisma.leaveBalance.deleteMany(),
    prisma.leaveType.deleteMany(),
    prisma.shift.deleteMany(),
    prisma.employee.deleteMany(),
    prisma.position.deleteMany(),
    prisma.department.deleteMany(),
    prisma.skill.deleteMany(),
  ]);
  console.log("✅ All tables cleared");

  // ── 2. Departments ───────────────────────────────────────────────
  console.log("🏢 Creating departments...");

  const deptExec = await prisma.department.create({
    data: {
      name: "Executive",
      code: "EXEC",
      description: "Executive leadership team",
      isActive: true,
    },
  });

  const deptEng = await prisma.department.create({
    data: {
      name: "Engineering",
      code: "ENG",
      description: "Software engineering department",
      parentId: deptExec.id,
      isActive: true,
    },
  });

  const deptFE = await prisma.department.create({
    data: {
      name: "Frontend Team",
      code: "ENG-FE",
      description: "Frontend engineering team",
      parentId: deptEng.id,
      isActive: true,
    },
  });

  const deptBE = await prisma.department.create({
    data: {
      name: "Backend Team",
      code: "ENG-BE",
      description: "Backend engineering team",
      parentId: deptEng.id,
      isActive: true,
    },
  });

  const deptHR = await prisma.department.create({
    data: {
      name: "Human Resources",
      code: "HR",
      description: "Human resources and people operations",
      parentId: deptExec.id,
      isActive: true,
    },
  });

  const deptMKT = await prisma.department.create({
    data: {
      name: "Marketing",
      code: "MKT",
      description: "Marketing and communications",
      parentId: deptExec.id,
      isActive: true,
    },
  });

  console.log("✅ 6 departments created");

  // ── 3. Positions ─────────────────────────────────────────────────
  console.log("💼 Creating positions...");

  const posCEO = await prisma.position.create({
    data: {
      title: "CEO",
      departmentId: deptExec.id,
      description: "Chief Executive Officer",
      level: 10,
      minSalary: new Decimal(150000),
      maxSalary: new Decimal(200000),
    },
  });

  const posVPEng = await prisma.position.create({
    data: {
      title: "VP of Engineering",
      departmentId: deptEng.id,
      description: "Vice President of Engineering",
      level: 8,
      minSalary: new Decimal(120000),
      maxSalary: new Decimal(160000),
    },
  });

  const posFEDev = await prisma.position.create({
    data: {
      title: "Frontend Developer",
      departmentId: deptFE.id,
      description: "Frontend software developer",
      level: 3,
      minSalary: new Decimal(60000),
      maxSalary: new Decimal(80000),
    },
  });

  const posSrFEDev = await prisma.position.create({
    data: {
      title: "Senior Frontend Developer",
      departmentId: deptFE.id,
      description: "Senior frontend software developer",
      level: 5,
      minSalary: new Decimal(80000),
      maxSalary: new Decimal(110000),
    },
  });

  const posBEDev = await prisma.position.create({
    data: {
      title: "Backend Developer",
      departmentId: deptBE.id,
      description: "Backend software developer",
      level: 3,
      minSalary: new Decimal(60000),
      maxSalary: new Decimal(80000),
    },
  });

  const posSrBEDev = await prisma.position.create({
    data: {
      title: "Senior Backend Developer",
      departmentId: deptBE.id,
      description: "Senior backend software developer",
      level: 5,
      minSalary: new Decimal(80000),
      maxSalary: new Decimal(110000),
    },
  });

  const posHRMgr = await prisma.position.create({
    data: {
      title: "HR Manager",
      departmentId: deptHR.id,
      description: "Human resources manager",
      level: 6,
      minSalary: new Decimal(70000),
      maxSalary: new Decimal(100000),
    },
  });

  const posMKTSpec = await prisma.position.create({
    data: {
      title: "Marketing Specialist",
      departmentId: deptMKT.id,
      description: "Marketing and outreach specialist",
      level: 3,
      minSalary: new Decimal(50000),
      maxSalary: new Decimal(70000),
    },
  });

  console.log("✅ 8 positions created");

  // ── 4. Employees ─────────────────────────────────────────────────
  console.log("👤 Creating employees...");

  // CEO - no manager
  const empCEO = await prisma.employee.create({
    data: {
      firstName: "Margaret",
      lastName: "Chen",
      email: "margaret.chen@forge-hr.io",
      phone: "+1-555-100-0001",
      type: EmployeeType.FULL_TIME,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-001",
      departmentId: deptExec.id,
      positionId: posCEO.id,
      dateOfBirth: new Date("1975-03-15"),
      gender: Gender.FEMALE,
      address: "123 Executive Drive",
      city: "San Francisco",
      state: "CA",
      country: "USA",
      hireDate: hireDate(3),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Margaret",
      bio: "Experienced leader with 20+ years in tech. Passionate about building impactful products for underserved communities.",
      salary: new Decimal(180000),
      salaryFrequency: SalaryFrequency.ANNUALLY,
      tags: ["leadership", "strategy"],
    },
  });

  // VP of Engineering - reports to CEO
  const empVPEng = await prisma.employee.create({
    data: {
      firstName: "David",
      lastName: "Okafor",
      email: "david.okafor@forge-hr.io",
      phone: "+1-555-100-0002",
      type: EmployeeType.FULL_TIME,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-002",
      departmentId: deptEng.id,
      positionId: posVPEng.id,
      managerId: empCEO.id,
      dateOfBirth: new Date("1982-07-22"),
      gender: Gender.MALE,
      address: "456 Tech Blvd",
      city: "San Francisco",
      state: "CA",
      country: "USA",
      hireDate: hireDate(2, 6),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=David",
      bio: "Engineering leader focused on scalable architectures and team growth.",
      salary: new Decimal(145000),
      salaryFrequency: SalaryFrequency.ANNUALLY,
      tags: ["engineering", "architecture"],
    },
  });

  // HR Manager - reports to CEO
  const empHRMgr = await prisma.employee.create({
    data: {
      firstName: "Priya",
      lastName: "Sharma",
      email: "priya.sharma@forge-hr.io",
      phone: "+1-555-100-0003",
      type: EmployeeType.FULL_TIME,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-003",
      departmentId: deptHR.id,
      positionId: posHRMgr.id,
      managerId: empCEO.id,
      dateOfBirth: new Date("1988-11-05"),
      gender: Gender.FEMALE,
      address: "789 People Lane",
      city: "Oakland",
      state: "CA",
      country: "USA",
      emergencyContactName: "Raj Sharma",
      emergencyContactPhone: "+1-555-200-0003",
      hireDate: hireDate(2, 3),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Priya",
      bio: "People-first HR professional with expertise in nonprofit talent management.",
      salary: new Decimal(85000),
      salaryFrequency: SalaryFrequency.ANNUALLY,
      tags: ["hr", "talent"],
    },
  });

  // Marketing Specialist - reports to CEO
  const empMKT = await prisma.employee.create({
    data: {
      firstName: "Carlos",
      lastName: "Rivera",
      email: "carlos.rivera@forge-hr.io",
      phone: "+1-555-100-0004",
      type: EmployeeType.FULL_TIME,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-004",
      departmentId: deptMKT.id,
      positionId: posMKTSpec.id,
      managerId: empCEO.id,
      dateOfBirth: new Date("1992-05-18"),
      gender: Gender.MALE,
      address: "321 Marketing Ave",
      city: "San Jose",
      state: "CA",
      country: "USA",
      hireDate: hireDate(1, 8),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Carlos",
      salary: new Decimal(58000),
      salaryFrequency: SalaryFrequency.ANNUALLY,
      tags: ["marketing", "social-media"],
    },
  });

  // Senior Frontend Dev - reports to VP Eng
  const empSrFE = await prisma.employee.create({
    data: {
      firstName: "Aisha",
      lastName: "Johnson",
      email: "aisha.johnson@forge-hr.io",
      phone: "+1-555-100-0005",
      type: EmployeeType.FULL_TIME,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-005",
      departmentId: deptFE.id,
      positionId: posSrFEDev.id,
      managerId: empVPEng.id,
      dateOfBirth: new Date("1990-01-30"),
      gender: Gender.FEMALE,
      address: "555 React Road",
      city: "Berkeley",
      state: "CA",
      country: "USA",
      emergencyContactName: "Marcus Johnson",
      emergencyContactPhone: "+1-555-200-0005",
      hireDate: hireDate(2),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Aisha",
      bio: "Frontend architect with deep React and TypeScript expertise.",
      salary: new Decimal(95000),
      salaryFrequency: SalaryFrequency.ANNUALLY,
      tags: ["frontend", "react", "typescript"],
    },
  });

  // Senior Backend Dev - reports to VP Eng
  const empSrBE = await prisma.employee.create({
    data: {
      firstName: "James",
      lastName: "Park",
      email: "james.park@forge-hr.io",
      phone: "+1-555-100-0006",
      type: EmployeeType.FULL_TIME,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-006",
      departmentId: deptBE.id,
      positionId: posSrBEDev.id,
      managerId: empVPEng.id,
      dateOfBirth: new Date("1987-09-12"),
      gender: Gender.MALE,
      address: "777 API Street",
      city: "San Francisco",
      state: "CA",
      country: "USA",
      hireDate: hireDate(1, 10),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=James",
      bio: "Backend engineer specializing in distributed systems and PostgreSQL.",
      salary: new Decimal(100000),
      salaryFrequency: SalaryFrequency.ANNUALLY,
      tags: ["backend", "node", "postgresql"],
    },
  });

  // Frontend Dev - reports to Senior FE
  const empFE1 = await prisma.employee.create({
    data: {
      firstName: "Luna",
      lastName: "Martinez",
      email: "luna.martinez@forge-hr.io",
      phone: "+1-555-100-0007",
      type: EmployeeType.FULL_TIME,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-007",
      departmentId: deptFE.id,
      positionId: posFEDev.id,
      managerId: empSrFE.id,
      dateOfBirth: new Date("1995-04-08"),
      gender: Gender.FEMALE,
      address: "888 Component Ct",
      city: "Palo Alto",
      state: "CA",
      country: "USA",
      hireDate: hireDate(1, 2),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Luna",
      salary: new Decimal(72000),
      salaryFrequency: SalaryFrequency.ANNUALLY,
      tags: ["frontend", "css"],
    },
  });

  // Frontend Dev - reports to Senior FE
  const empFE2 = await prisma.employee.create({
    data: {
      firstName: "Kevin",
      lastName: "Nguyen",
      email: "kevin.nguyen@forge-hr.io",
      phone: "+1-555-100-0008",
      type: EmployeeType.FULL_TIME,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-008",
      departmentId: deptFE.id,
      positionId: posFEDev.id,
      managerId: empSrFE.id,
      dateOfBirth: new Date("1996-12-25"),
      gender: Gender.MALE,
      address: "999 Pixel Place",
      city: "Mountain View",
      state: "CA",
      country: "USA",
      emergencyContactName: "Linh Nguyen",
      emergencyContactPhone: "+1-555-200-0008",
      hireDate: hireDate(0, -6),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Kevin",
      salary: new Decimal(68000),
      salaryFrequency: SalaryFrequency.ANNUALLY,
      tags: ["frontend", "accessibility"],
    },
  });

  // Backend Dev - reports to Senior BE
  const empBE1 = await prisma.employee.create({
    data: {
      firstName: "Sarah",
      lastName: "Thompson",
      email: "sarah.thompson@forge-hr.io",
      phone: "+1-555-100-0009",
      type: EmployeeType.FULL_TIME,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-009",
      departmentId: deptBE.id,
      positionId: posBEDev.id,
      managerId: empSrBE.id,
      dateOfBirth: new Date("1993-08-14"),
      gender: Gender.FEMALE,
      address: "111 Backend Blvd",
      city: "Fremont",
      state: "CA",
      country: "USA",
      hireDate: hireDate(1),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Sarah",
      salary: new Decimal(70000),
      salaryFrequency: SalaryFrequency.ANNUALLY,
      tags: ["backend", "python"],
    },
  });

  // Backend Dev - reports to Senior BE
  const empBE2 = await prisma.employee.create({
    data: {
      firstName: "Omar",
      lastName: "Hassan",
      email: "omar.hassan@forge-hr.io",
      phone: "+1-555-100-0010",
      type: EmployeeType.FULL_TIME,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-010",
      departmentId: deptBE.id,
      positionId: posBEDev.id,
      managerId: empSrBE.id,
      dateOfBirth: new Date("1994-02-28"),
      gender: Gender.MALE,
      address: "222 Server St",
      city: "Sunnyvale",
      state: "CA",
      country: "USA",
      hireDate: hireDate(0, -4),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Omar",
      salary: new Decimal(67000),
      salaryFrequency: SalaryFrequency.ANNUALLY,
      tags: ["backend", "devops"],
    },
  });

  // Part-time employees
  const empPT1 = await prisma.employee.create({
    data: {
      firstName: "Emily",
      lastName: "Brooks",
      email: "emily.brooks@forge-hr.io",
      phone: "+1-555-100-0011",
      type: EmployeeType.PART_TIME,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-011",
      departmentId: deptMKT.id,
      positionId: posMKTSpec.id,
      managerId: empCEO.id,
      dateOfBirth: new Date("1998-06-20"),
      gender: Gender.FEMALE,
      hireDate: hireDate(0, -8),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Emily",
      salary: new Decimal(30000),
      salaryFrequency: SalaryFrequency.ANNUALLY,
      tags: ["marketing", "content"],
    },
  });

  const empPT2 = await prisma.employee.create({
    data: {
      firstName: "Alex",
      lastName: "Kim",
      email: "alex.kim@forge-hr.io",
      phone: "+1-555-100-0012",
      type: EmployeeType.PART_TIME,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-012",
      departmentId: deptHR.id,
      positionId: posHRMgr.id,
      managerId: empHRMgr.id,
      dateOfBirth: new Date("1997-10-11"),
      gender: Gender.NON_BINARY,
      hireDate: hireDate(0, -3),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Alex",
      salary: new Decimal(35000),
      salaryFrequency: SalaryFrequency.ANNUALLY,
      tags: ["hr", "recruiting"],
    },
  });

  // Volunteers
  const empVol1 = await prisma.employee.create({
    data: {
      firstName: "Grace",
      lastName: "Adeyemi",
      email: "grace.adeyemi@forge-hr.io",
      phone: "+1-555-100-0013",
      type: EmployeeType.VOLUNTEER,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-013",
      departmentId: deptFE.id,
      positionId: posFEDev.id,
      managerId: empSrFE.id,
      dateOfBirth: new Date("2000-03-09"),
      gender: Gender.FEMALE,
      hireDate: hireDate(0, -2),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Grace",
      bio: "Computer science student volunteering to gain frontend experience.",
      tags: ["volunteer", "frontend"],
    },
  });

  const empVol2 = await prisma.employee.create({
    data: {
      firstName: "Mateo",
      lastName: "Gonzalez",
      email: "mateo.gonzalez@forge-hr.io",
      phone: "+1-555-100-0014",
      type: EmployeeType.VOLUNTEER,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-014",
      departmentId: deptBE.id,
      positionId: posBEDev.id,
      managerId: empSrBE.id,
      dateOfBirth: new Date("1999-07-15"),
      gender: Gender.MALE,
      hireDate: hireDate(0, -1),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Mateo",
      bio: "Recent bootcamp graduate volunteering to build portfolio projects.",
      tags: ["volunteer", "backend"],
    },
  });

  const empVol3 = await prisma.employee.create({
    data: {
      firstName: "Yuki",
      lastName: "Tanaka",
      email: "yuki.tanaka@forge-hr.io",
      phone: "+1-555-100-0015",
      type: EmployeeType.VOLUNTEER,
      status: EmployeeStatus.ACTIVE,
      employeeId: "EMP-015",
      departmentId: deptMKT.id,
      positionId: posMKTSpec.id,
      managerId: empMKT.id,
      dateOfBirth: new Date("2001-01-22"),
      gender: Gender.PREFER_NOT_TO_SAY,
      hireDate: hireDate(0, -1),
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Yuki",
      bio: "Marketing intern transitioning to volunteer role. Loves data-driven campaigns.",
      tags: ["volunteer", "marketing", "analytics"],
    },
  });

  const allEmployees = [
    empCEO, empVPEng, empHRMgr, empMKT, empSrFE, empSrBE,
    empFE1, empFE2, empBE1, empBE2, empPT1, empPT2,
    empVol1, empVol2, empVol3,
  ];

  console.log("✅ 15 employees created (10 full-time, 2 part-time, 3 volunteers)");

  // ── 5. Leave Types ───────────────────────────────────────────────
  console.log("🏖️  Creating leave types...");

  const ltAnnual = await prisma.leaveType.create({
    data: {
      name: "Annual Leave",
      code: "AL",
      description: "Annual paid time off",
      defaultDays: 20,
      isPaid: true,
      color: "#3b82f6",
    },
  });

  const ltSick = await prisma.leaveType.create({
    data: {
      name: "Sick Leave",
      code: "SL",
      description: "Sick days for illness or medical appointments",
      defaultDays: 10,
      isPaid: true,
      color: "#ef4444",
    },
  });

  const ltPersonal = await prisma.leaveType.create({
    data: {
      name: "Personal Leave",
      code: "PL",
      description: "Personal days for errands or family matters",
      defaultDays: 5,
      isPaid: true,
      color: "#f59e0b",
    },
  });

  const ltUnpaid = await prisma.leaveType.create({
    data: {
      name: "Unpaid Leave",
      code: "UL",
      description: "Unpaid time off",
      defaultDays: 30,
      isPaid: false,
      color: "#6b7280",
    },
  });

  const ltVTO = await prisma.leaveType.create({
    data: {
      name: "Volunteer Time Off",
      code: "VTO",
      description: "Paid time off for volunteering activities",
      defaultDays: 5,
      isPaid: true,
      color: "#10b981",
    },
  });

  const allLeaveTypes = [ltAnnual, ltSick, ltPersonal, ltUnpaid, ltVTO];

  console.log("✅ 5 leave types created");

  // ── 6. Leave Balances ────────────────────────────────────────────
  console.log("📊 Creating leave balances...");

  const currentYear = 2024;
  const leaveBalanceData = allEmployees.flatMap((emp) =>
    allLeaveTypes.map((lt) => ({
      employeeId: emp.id,
      leaveTypeId: lt.id,
      year: currentYear,
      totalDays: new Decimal(lt.defaultDays),
      usedDays: new Decimal(0),
      pendingDays: new Decimal(0),
      carryForward: new Decimal(0),
    }))
  );

  await prisma.leaveBalance.createMany({ data: leaveBalanceData });
  console.log(`✅ ${leaveBalanceData.length} leave balances created`);

  // ── 7. Skills ────────────────────────────────────────────────────
  console.log("🎯 Creating skills...");

  const skillsData = [
    { name: "TypeScript", category: "Programming", description: "TypeScript language proficiency" },
    { name: "React", category: "Programming", description: "React framework and ecosystem" },
    { name: "Node.js", category: "Programming", description: "Server-side JavaScript runtime" },
    { name: "Python", category: "Programming", description: "Python language proficiency" },
    { name: "PostgreSQL", category: "Database", description: "PostgreSQL database management" },
    { name: "Project Management", category: "Soft Skills", description: "Project planning and execution" },
    { name: "First Aid", category: "Certification", description: "Basic first aid and CPR" },
    { name: "Public Speaking", category: "Soft Skills", description: "Public speaking and presentation skills" },
    { name: "Data Analysis", category: "Analytics", description: "Data analysis and visualization" },
    { name: "Design", category: "Creative", description: "UI/UX and graphic design" },
  ];

  const skills = await Promise.all(
    skillsData.map((s) => prisma.skill.create({ data: s }))
  );

  const [skTS, skReact, skNode, skPython, skPG, skPM, skFirstAid, skPublicSpeaking, skDataAnalysis, skDesign] = skills;

  console.log("✅ 10 skills created");

  // ── 8. Employee Skills ───────────────────────────────────────────
  console.log("🧩 Creating employee skills...");

  const now = new Date();
  const thirtyDaysFromNow = daysFromNow(30);
  const twentyDaysFromNow = daysFromNow(20);

  const employeeSkillsData = [
    // CEO
    { employeeId: empCEO.id, skillId: skPM.id, proficiency: SkillProficiency.EXPERT },
    { employeeId: empCEO.id, skillId: skPublicSpeaking.id, proficiency: SkillProficiency.EXPERT },
    // VP Eng
    { employeeId: empVPEng.id, skillId: skTS.id, proficiency: SkillProficiency.ADVANCED },
    { employeeId: empVPEng.id, skillId: skPM.id, proficiency: SkillProficiency.ADVANCED },
    // Senior FE
    { employeeId: empSrFE.id, skillId: skTS.id, proficiency: SkillProficiency.EXPERT },
    { employeeId: empSrFE.id, skillId: skReact.id, proficiency: SkillProficiency.EXPERT },
    { employeeId: empSrFE.id, skillId: skDesign.id, proficiency: SkillProficiency.INTERMEDIATE },
    // Senior BE
    { employeeId: empSrBE.id, skillId: skNode.id, proficiency: SkillProficiency.EXPERT },
    { employeeId: empSrBE.id, skillId: skPG.id, proficiency: SkillProficiency.ADVANCED },
    { employeeId: empSrBE.id, skillId: skPython.id, proficiency: SkillProficiency.INTERMEDIATE },
    // FE Devs
    { employeeId: empFE1.id, skillId: skReact.id, proficiency: SkillProficiency.INTERMEDIATE },
    { employeeId: empFE1.id, skillId: skTS.id, proficiency: SkillProficiency.INTERMEDIATE },
    { employeeId: empFE2.id, skillId: skReact.id, proficiency: SkillProficiency.BEGINNER },
    { employeeId: empFE2.id, skillId: skDesign.id, proficiency: SkillProficiency.BEGINNER },
    // BE Devs
    { employeeId: empBE1.id, skillId: skPython.id, proficiency: SkillProficiency.ADVANCED },
    { employeeId: empBE1.id, skillId: skPG.id, proficiency: SkillProficiency.INTERMEDIATE },
    { employeeId: empBE2.id, skillId: skNode.id, proficiency: SkillProficiency.INTERMEDIATE },
    // HR Manager - first aid cert expiring soon
    { employeeId: empHRMgr.id, skillId: skFirstAid.id, proficiency: SkillProficiency.INTERMEDIATE, certifiedDate: daysAgo(350), expiryDate: twentyDaysFromNow },
    { employeeId: empHRMgr.id, skillId: skPM.id, proficiency: SkillProficiency.INTERMEDIATE },
    // Marketing
    { employeeId: empMKT.id, skillId: skDataAnalysis.id, proficiency: SkillProficiency.ADVANCED, certifiedDate: daysAgo(180), expiryDate: daysFromNow(185) },
  ];

  await Promise.all(
    employeeSkillsData.map((es) =>
      prisma.employeeSkill.create({ data: es })
    )
  );

  console.log("✅ 20 employee skills created");

  // ── 9. Shifts ────────────────────────────────────────────────────
  console.log("📅 Creating shifts...");

  const shiftDefs = [
    { name: "Morning Shift A", dayOffset: 1, start: 8, end: 12, deptId: deptFE.id, capacity: 3 },
    { name: "Afternoon Shift A", dayOffset: 1, start: 13, end: 17, deptId: deptFE.id, capacity: 3 },
    { name: "Evening Shift A", dayOffset: 1, start: 17, end: 21, deptId: deptBE.id, capacity: 2 },
    { name: "Morning Shift B", dayOffset: 2, start: 8, end: 12, deptId: deptBE.id, capacity: 3 },
    { name: "Afternoon Shift B", dayOffset: 2, start: 13, end: 17, deptId: deptFE.id, capacity: 2 },
    { name: "Morning Shift C", dayOffset: 3, start: 8, end: 12, deptId: deptFE.id, capacity: 3 },
    { name: "Afternoon Shift C", dayOffset: 3, start: 13, end: 17, deptId: deptBE.id, capacity: 2 },
    { name: "Morning Shift D", dayOffset: 4, start: 8, end: 12, deptId: deptHR.id, capacity: 2 },
    { name: "Afternoon Shift D", dayOffset: 4, start: 13, end: 17, deptId: deptMKT.id, capacity: 2 },
    { name: "Morning Shift E", dayOffset: 5, start: 8, end: 12, deptId: deptEng.id, capacity: 4 },
  ];

  const shifts = await Promise.all(
    shiftDefs.map((s) => {
      const shiftDate = daysFromNow(s.dayOffset);
      return prisma.shift.create({
        data: {
          name: s.name,
          date: shiftDate,
          startTime: dateAt(shiftDate, s.start),
          endTime: dateAt(shiftDate, s.end),
          departmentId: s.deptId,
          status: ShiftStatus.SCHEDULED,
          capacity: s.capacity,
          filledCount: 0,
          createdById: empVPEng.id,
        },
      });
    })
  );

  console.log("✅ 10 shifts created");

  // ── 10. Shift Assignments ────────────────────────────────────────
  console.log("📋 Creating shift assignments...");

  const shiftAssignmentData = [
    { shiftId: shifts[0]!.id, employeeId: empSrFE.id, status: ShiftAssignmentStatus.CONFIRMED },
    { shiftId: shifts[0]!.id, employeeId: empFE1.id, status: ShiftAssignmentStatus.ASSIGNED },
    { shiftId: shifts[1]!.id, employeeId: empFE2.id, status: ShiftAssignmentStatus.ASSIGNED },
    { shiftId: shifts[2]!.id, employeeId: empSrBE.id, status: ShiftAssignmentStatus.CONFIRMED },
    { shiftId: shifts[2]!.id, employeeId: empBE1.id, status: ShiftAssignmentStatus.ASSIGNED },
    { shiftId: shifts[3]!.id, employeeId: empBE2.id, status: ShiftAssignmentStatus.ASSIGNED },
    { shiftId: shifts[4]!.id, employeeId: empVol1.id, status: ShiftAssignmentStatus.ASSIGNED },
    { shiftId: shifts[5]!.id, employeeId: empFE1.id, status: ShiftAssignmentStatus.CONFIRMED },
    { shiftId: shifts[7]!.id, employeeId: empHRMgr.id, status: ShiftAssignmentStatus.CONFIRMED },
    { shiftId: shifts[7]!.id, employeeId: empPT2.id, status: ShiftAssignmentStatus.ASSIGNED },
    { shiftId: shifts[8]!.id, employeeId: empMKT.id, status: ShiftAssignmentStatus.CONFIRMED },
    { shiftId: shifts[9]!.id, employeeId: empVPEng.id, status: ShiftAssignmentStatus.CONFIRMED },
  ];

  await prisma.shiftAssignment.createMany({ data: shiftAssignmentData });

  // Update filledCount on shifts
  const shiftFillCounts: Record<string, number> = {};
  for (const sa of shiftAssignmentData) {
    shiftFillCounts[sa.shiftId] = (shiftFillCounts[sa.shiftId] || 0) + 1;
  }
  await Promise.all(
    Object.entries(shiftFillCounts).map(([shiftId, count]) =>
      prisma.shift.update({ where: { id: shiftId }, data: { filledCount: count } })
    )
  );

  console.log("✅ 12 shift assignments created");

  // ── 11. Attendance Records ───────────────────────────────────────
  console.log("⏰ Creating attendance records...");

  const attendanceEmployees = [empSrFE, empSrBE, empFE1, empFE2, empBE1, empBE2, empHRMgr, empMKT, empVPEng, empCEO];

  interface AttendanceInput {
    employeeId: string;
    date: Date;
    checkIn: Date;
    checkOut: Date | null;
    status: AttendanceStatus;
    hoursWorked: Decimal | null;
    overtimeHours: Decimal;
    notes: string | null;
  }

  const attendanceRecords: AttendanceInput[] = [];

  // Past 2 weeks of workdays (skip weekends)
  for (let dayBack = 1; dayBack <= 14; dayBack++) {
    const day = daysAgo(dayBack);
    const dow = day.getDay();
    if (dow === 0 || dow === 6) continue; // skip weekends

    // Pick 3 employees per day (rotate through the list)
    const startIdx = (dayBack - 1) * 3;
    for (let i = 0; i < 3; i++) {
      const emp = attendanceEmployees[(startIdx + i) % attendanceEmployees.length]!;

      // Vary the attendance status
      let status: AttendanceStatus;
      let checkInHour: number;
      let checkInMinute: number;
      let checkOutHour: number;
      let hours: number;
      let overtime: number;
      let notes: string | null = null;

      const roll = (dayBack * 7 + i * 3) % 10; // deterministic "random"

      if (roll < 5) {
        // Present, on time
        status = AttendanceStatus.PRESENT;
        checkInHour = 9;
        checkInMinute = 0 + (roll * 2);
        checkOutHour = 17;
        hours = 8.0;
        overtime = 0;
      } else if (roll < 7) {
        // Late
        status = AttendanceStatus.LATE;
        checkInHour = 9;
        checkInMinute = 20 + (roll * 5);
        checkOutHour = 17;
        hours = 7.5;
        overtime = 0;
        notes = "Arrived late due to traffic";
      } else if (roll < 8) {
        // Present with overtime
        status = AttendanceStatus.PRESENT;
        checkInHour = 8;
        checkInMinute = 30;
        checkOutHour = 19;
        hours = 10.5;
        overtime = 2.5;
        notes = "Sprint deadline — stayed late";
      } else if (roll < 9) {
        // Half day
        status = AttendanceStatus.HALF_DAY;
        checkInHour = 9;
        checkInMinute = 0;
        checkOutHour = 13;
        hours = 4.0;
        overtime = 0;
        notes = "Left early — doctor appointment";
      } else {
        // Absent
        status = AttendanceStatus.ABSENT;
        checkInHour = 0;
        checkInMinute = 0;
        checkOutHour = 0;
        hours = 0;
        overtime = 0;
        notes = "Called in sick";
      }

      if (status === AttendanceStatus.ABSENT) {
        attendanceRecords.push({
          employeeId: emp.id,
          date: day,
          checkIn: dateAt(day, 0, 0),
          checkOut: null,
          status,
          hoursWorked: null,
          overtimeHours: new Decimal(0),
          notes,
        });
      } else {
        attendanceRecords.push({
          employeeId: emp.id,
          date: day,
          checkIn: dateAt(day, checkInHour, checkInMinute),
          checkOut: dateAt(day, checkOutHour, 0),
          status,
          hoursWorked: new Decimal(hours),
          overtimeHours: new Decimal(overtime),
          notes,
        });
      }
    }
  }

  // Deduplicate by (employeeId, date) — keep only the first occurrence
  const seenAttendance = new Set<string>();
  const uniqueAttendance = attendanceRecords.filter((a) => {
    const key = `${a.employeeId}-${a.date.toISOString().slice(0, 10)}`;
    if (seenAttendance.has(key)) return false;
    seenAttendance.add(key);
    return true;
  });

  await prisma.attendance.createMany({ data: uniqueAttendance });
  console.log(`✅ ${uniqueAttendance.length} attendance records created`);

  // ── 12. Leave Requests ───────────────────────────────────────────
  console.log("✈️  Creating leave requests...");

  // Pending 1
  await prisma.leaveRequest.create({
    data: {
      employeeId: empFE1.id,
      leaveTypeId: ltAnnual.id,
      startDate: daysFromNow(10),
      endDate: daysFromNow(14),
      days: new Decimal(5),
      reason: "Family vacation — visiting parents",
      status: LeaveRequestStatus.PENDING,
    },
  });

  // Pending 2
  await prisma.leaveRequest.create({
    data: {
      employeeId: empBE1.id,
      leaveTypeId: ltPersonal.id,
      startDate: daysFromNow(7),
      endDate: daysFromNow(7),
      days: new Decimal(1),
      reason: "Moving to a new apartment",
      status: LeaveRequestStatus.PENDING,
    },
  });

  // Approved
  await prisma.leaveRequest.create({
    data: {
      employeeId: empSrFE.id,
      leaveTypeId: ltAnnual.id,
      startDate: daysFromNow(20),
      endDate: daysFromNow(24),
      days: new Decimal(5),
      reason: "Annual vacation — hiking trip",
      status: LeaveRequestStatus.APPROVED,
      reviewedById: empVPEng.id,
      reviewedAt: daysAgo(2),
      reviewNotes: "Approved. Enjoy your trip!",
    },
  });

  // Rejected
  await prisma.leaveRequest.create({
    data: {
      employeeId: empMKT.id,
      leaveTypeId: ltAnnual.id,
      startDate: daysFromNow(3),
      endDate: daysFromNow(7),
      days: new Decimal(5),
      reason: "Want to attend a conference",
      status: LeaveRequestStatus.REJECTED,
      reviewedById: empCEO.id,
      reviewedAt: daysAgo(1),
      reviewNotes: "Conflicts with the product launch. Please reschedule.",
    },
  });

  // Cancelled
  await prisma.leaveRequest.create({
    data: {
      employeeId: empBE2.id,
      leaveTypeId: ltSick.id,
      startDate: daysFromNow(5),
      endDate: daysFromNow(6),
      days: new Decimal(2),
      reason: "Feeling unwell",
      status: LeaveRequestStatus.CANCELLED,
    },
  });

  console.log("✅ 5 leave requests created");

  // ── 13. Onboarding Templates ─────────────────────────────────────
  console.log("📝 Creating onboarding templates...");

  const engineeringTasks = [
    { id: "eng-1", title: "Set up development environment", description: "Install IDE, Node.js, Docker, and clone repos", order: 1, category: "Setup" },
    { id: "eng-2", title: "Complete security training", description: "Finish the online security awareness course", order: 2, category: "Training" },
    { id: "eng-3", title: "Read architecture documentation", description: "Review system architecture docs and ADRs", order: 3, category: "Learning" },
    { id: "eng-4", title: "Set up database access", description: "Request and configure PostgreSQL credentials", order: 4, category: "Setup" },
    { id: "eng-5", title: "Pair programming session", description: "Complete 2 pair programming sessions with team lead", order: 5, category: "Learning" },
    { id: "eng-6", title: "Submit first pull request", description: "Pick a starter issue and submit a PR for review", order: 6, category: "Milestone" },
    { id: "eng-7", title: "Attend team standup (1 week)", description: "Participate in daily standups for your first week", order: 7, category: "Integration" },
    { id: "eng-8", title: "30-day check-in with manager", description: "Schedule and complete 30-day onboarding review", order: 8, category: "Review" },
  ];

  const generalTasks = [
    { id: "gen-1", title: "Complete HR paperwork", description: "Fill out tax forms, emergency contacts, and benefits enrollment", order: 1, category: "Admin" },
    { id: "gen-2", title: "Office tour and introductions", description: "Tour the office and meet key team members", order: 2, category: "Integration" },
    { id: "gen-3", title: "Review employee handbook", description: "Read the employee handbook and sign acknowledgment", order: 3, category: "Compliance" },
    { id: "gen-4", title: "Set up email and communication tools", description: "Configure email, Slack, and calendar", order: 4, category: "Setup" },
    { id: "gen-5", title: "Meet with your manager", description: "Initial 1-on-1 to discuss role expectations and goals", order: 5, category: "Integration" },
  ];

  const engTemplate = await prisma.onboardingTemplate.create({
    data: {
      name: "Engineering Onboarding",
      description: "Standard onboarding checklist for all engineering hires",
      departmentId: deptEng.id,
      tasks: engineeringTasks,
      isActive: true,
    },
  });

  const generalTemplate = await prisma.onboardingTemplate.create({
    data: {
      name: "General Onboarding",
      description: "General onboarding checklist for all new hires",
      tasks: generalTasks,
      isActive: true,
    },
  });

  console.log("✅ 2 onboarding templates created");

  // ── 14. Onboarding Progress ──────────────────────────────────────
  console.log("🚀 Creating onboarding progress...");

  // Kevin Nguyen - new-ish hire, partially through engineering onboarding
  const kevinProgress = engineeringTasks.map((t, i) => ({
    ...t,
    completedAt: i < 4 ? daysAgo(10 - i * 2).toISOString() : null,
  }));

  await prisma.onboardingProgress.create({
    data: {
      employeeId: empFE2.id,
      templateId: engTemplate.id,
      status: OnboardingStatus.IN_PROGRESS,
      startedAt: daysAgo(14),
      tasks: kevinProgress,
    },
  });

  // Omar Hassan - new hire, just started general onboarding
  const omarProgress = generalTasks.map((t, i) => ({
    ...t,
    completedAt: i < 2 ? daysAgo(3 - i).toISOString() : null,
  }));

  await prisma.onboardingProgress.create({
    data: {
      employeeId: empBE2.id,
      templateId: generalTemplate.id,
      status: OnboardingStatus.IN_PROGRESS,
      startedAt: daysAgo(5),
      tasks: omarProgress,
    },
  });

  console.log("✅ 2 onboarding progress records created");

  // ── 15. Activity Logs ────────────────────────────────────────────
  console.log("📋 Creating activity logs...");

  const activityLogs = [
    {
      entityType: "Employee",
      entityId: empFE2.id,
      action: "EMPLOYEE_CREATED",
      changes: { firstName: "Kevin", lastName: "Nguyen", type: "FULL_TIME" },
      performedById: empHRMgr.id,
      createdAt: daysAgo(180),
    },
    {
      entityType: "Employee",
      entityId: empBE2.id,
      action: "EMPLOYEE_CREATED",
      changes: { firstName: "Omar", lastName: "Hassan", type: "FULL_TIME" },
      performedById: empHRMgr.id,
      createdAt: daysAgo(120),
    },
    {
      entityType: "Employee",
      entityId: empVol1.id,
      action: "EMPLOYEE_CREATED",
      changes: { firstName: "Grace", lastName: "Adeyemi", type: "VOLUNTEER" },
      performedById: empHRMgr.id,
      createdAt: daysAgo(60),
    },
    {
      entityType: "LeaveRequest",
      entityId: empSrFE.id,
      action: "LEAVE_APPROVED",
      changes: { status: "APPROVED", days: 5, leaveType: "Annual Leave" },
      performedById: empVPEng.id,
      createdAt: daysAgo(2),
    },
    {
      entityType: "LeaveRequest",
      entityId: empMKT.id,
      action: "LEAVE_REJECTED",
      changes: { status: "REJECTED", reason: "Conflicts with product launch" },
      performedById: empCEO.id,
      createdAt: daysAgo(1),
    },
    {
      entityType: "Attendance",
      entityId: empSrFE.id,
      action: "ATTENDANCE_CHECK_IN",
      changes: { checkIn: "09:00", date: daysAgo(1).toISOString().slice(0, 10) },
      performedById: empSrFE.id,
      createdAt: daysAgo(1),
    },
    {
      entityType: "Attendance",
      entityId: empSrBE.id,
      action: "ATTENDANCE_CHECK_IN",
      changes: { checkIn: "08:45", date: daysAgo(1).toISOString().slice(0, 10) },
      performedById: empSrBE.id,
      createdAt: daysAgo(1),
    },
    {
      entityType: "Shift",
      entityId: shifts[0]!.id,
      action: "SHIFT_CREATED",
      changes: { name: "Morning Shift A", department: "Frontend Team" },
      performedById: empVPEng.id,
      createdAt: daysAgo(3),
    },
    {
      entityType: "Onboarding",
      entityId: empFE2.id,
      action: "ONBOARDING_TASK_COMPLETED",
      changes: { task: "Set up development environment", progress: "4/8" },
      performedById: empFE2.id,
      createdAt: daysAgo(4),
    },
    {
      entityType: "Employee",
      entityId: empSrFE.id,
      action: "EMPLOYEE_UPDATED",
      changes: { field: "salary", oldValue: 90000, newValue: 95000 },
      performedById: empVPEng.id,
      createdAt: daysAgo(30),
    },
  ];

  await prisma.activityLog.createMany({ data: activityLogs });
  console.log("✅ 10 activity logs created");

  // ── Done ─────────────────────────────────────────────────────────
  console.log("\n🎉 Seed completed successfully!");
  console.log("   Summary:");
  console.log("   - 6 departments");
  console.log("   - 8 positions");
  console.log("   - 15 employees (10 FT, 2 PT, 3 volunteers)");
  console.log("   - 5 leave types");
  console.log(`   - ${leaveBalanceData.length} leave balances`);
  console.log("   - 10 skills");
  console.log("   - 20 employee skills");
  console.log("   - 10 shifts");
  console.log("   - 12 shift assignments");
  console.log(`   - ${uniqueAttendance.length} attendance records`);
  console.log("   - 5 leave requests");
  console.log("   - 2 onboarding templates");
  console.log("   - 2 onboarding progress records");
  console.log("   - 10 activity logs");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    console.log("🔌 Disconnected from database");
  });
