import type { CrmSchema, Field, FieldType, Module } from "./types";

let n = 0;
const fid = () => `f${(++n).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function f(key: string, label: string, type: FieldType, extra: Partial<Field> = {}): Field {
  return { id: fid(), key, label, type, showInTable: true, ...extra };
}

export function m(key: string, name: string, singular: string, icon: string, fields: Field[], extra: Partial<Module> = {}): Module {
  return { id: `m_${key}`, key, name, singular, icon, fields, ...extra };
}

export interface Template {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  audience: string;
  /** Gallery filter group. */
  category: string;
  popular?: boolean;
  /** Short selling points shown on the gallery card. */
  highlights: string[];
  /** Example record titles and values used only to render the gallery preview. */
  samples: [string, string][];
  build: () => CrmSchema;
  keywords: string[];
}

const STAGES_SALES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];

// Every template stays within the Free plan's 3-module limit so it can be saved in the builder.
export const TEMPLATES: Template[] = [
  {
    id: "sales",
    name: "Sales CRM",
    description: "Capture leads, manage accounts and close deals with a staged pipeline and forecast values.",
    color: "#3355FF",
    icon: "TrendingUp",
    audience: "B2B sales teams",
    category: "Sales",
    popular: true,
    highlights: ["6-stage deal pipeline", "Deal value per stage", "Lead source tracking"],
    samples: [["Northwind renewal", "$24,000"], ["Globex expansion", "$58,500"], ["Initech pilot", "$9,800"], ["Umbrella Corp", "$41,000"], ["Stark Industries", "$120,000"], ["Wayne Enterprises", "$76,200"]],
    keywords: ["sales", "lead", "deal", "pipeline", "b2b", "prospect"],
    build: () => ({
      modules: [
        m("deals", "Deals", "Deal", "Handshake", [
          f("title", "Deal", "text", { required: true }),
          f("company", "Company", "relation", { relation: "companies" }),
          f("value", "Value", "currency"),
          f("stage", "Stage", "select", { options: STAGES_SALES }),
          f("probability", "Probability %", "number", { showInTable: false }),
          f("close", "Expected close", "date"),
          f("owner", "Owner", "text"),
        ], { pipelineField: "stage", valueField: "value" }),
        m("leads", "Leads", "Lead", "UserPlus", [
          f("name", "Full name", "text", { required: true }),
          f("company", "Company", "text"),
          f("email", "Email", "email"),
          f("phone", "Phone", "phone", { sensitive: true }),
          f("source", "Source", "select", { options: ["Website", "Referral", "LinkedIn", "Event", "Cold outreach", "Partner"] }),
          f("status", "Status", "select", { options: ["New", "Contacted", "Qualified", "Unqualified"] }),
          f("notes", "Notes", "longtext", { showInTable: false }),
        ], { pipelineField: "status" }),
        m("companies", "Companies", "Company", "Building2", [
          f("name", "Company name", "text", { required: true }),
          f("website", "Website", "url"),
          f("industry", "Industry", "select", { options: ["Software", "Retail", "Manufacturing", "Healthcare", "Finance", "Other"] }),
          f("employees", "Employees", "number"),
          f("tier", "Account tier", "select", { options: ["Strategic", "Growth", "SMB"] }),
        ]),
      ],
    }),
  },
  {
    id: "realestate",
    name: "Real estate",
    description: "Track listings, buyer enquiries and site visits from the first call to a booked unit.",
    color: "#0F9D7A",
    icon: "Home",
    audience: "Brokers and developers",
    category: "Property",
    highlights: ["Buyer journey board", "Site visit scheduling", "Budgets and listing prices"],
    samples: [["Rahul Mehta · 3BHK", "₹1.2 Cr"], ["Sea View Villa 12", "₹4.8 Cr"], ["Ananya Rao · Plot", "₹65 L"], ["Skyline Tower 9B", "₹2.1 Cr"], ["Green Acres Office", "₹3.4 Cr"], ["Kiran & family", "₹95 L"]],
    keywords: ["real estate", "property", "properties", "broker", "flat", "villa", "rent", "buyer", "site visit"],
    build: () => ({
      modules: [
        m("buyers", "Buyers", "Buyer", "Users", [
          f("name", "Name", "text", { required: true }),
          f("phone", "Phone", "phone", { sensitive: true }),
          f("email", "Email", "email"),
          f("budget", "Budget", "currency"),
          f("stage", "Stage", "select", { options: ["Enquiry", "Site visit", "Negotiation", "Booked", "Dropped"] }),
          f("property", "Interested in", "relation", { relation: "properties" }),
          f("source", "Source", "select", { options: ["Portal", "Walk-in", "Referral", "Social", "Hoarding"] }),
        ], { pipelineField: "stage", valueField: "budget" }),
        m("properties", "Properties", "Property", "Home", [
          f("title", "Property", "text", { required: true }),
          f("type", "Type", "select", { options: ["Apartment", "Villa", "Plot", "Office", "Shop"] }),
          f("location", "Location", "text"),
          f("area", "Area (sq ft)", "number"),
          f("price", "Price", "currency"),
          f("status", "Status", "select", { options: ["Available", "On hold", "Sold"] }),
        ], { pipelineField: "status", valueField: "price" }),
        m("visits", "Site visits", "Site visit", "Calendar", [
          f("title", "Visit", "text", { required: true }),
          f("buyer", "Buyer", "relation", { relation: "buyers" }),
          f("property", "Property", "relation", { relation: "properties" }),
          f("date", "Date", "date"),
          f("outcome", "Outcome", "select", { options: ["Scheduled", "Visited", "Interested", "Not interested", "No show"] }),
        ], { pipelineField: "outcome" }),
      ],
    }),
  },
  {
    id: "agency",
    name: "Agency & clients",
    description: "Run client accounts, delivery projects and invoicing for studios, agencies and consultants.",
    color: "#E2552D",
    icon: "Briefcase",
    audience: "Agencies and freelancers",
    category: "Services",
    highlights: ["Project delivery board", "Retainers and budgets", "Invoice status tracking"],
    samples: [["Brand refresh · Acme", "$18,000"], ["Website rebuild", "$32,500"], ["Q3 ad campaign", "$12,000"], ["Mobile app MVP", "$64,000"], ["SEO retainer", "$4,500"], ["Investor pitch deck", "$3,200"]],
    keywords: ["agency", "client", "project", "invoice", "studio", "freelance", "consult"],
    build: () => ({
      modules: [
        m("projects", "Projects", "Project", "FolderKanban", [
          f("name", "Project", "text", { required: true }),
          f("client", "Client", "relation", { relation: "clients" }),
          f("budget", "Budget", "currency"),
          f("stage", "Stage", "select", { options: ["Brief", "In progress", "Review", "Delivered"] }),
          f("lead", "Project lead", "text"),
          f("due", "Due", "date"),
        ], { pipelineField: "stage", valueField: "budget" }),
        m("clients", "Clients", "Client", "Briefcase", [
          f("name", "Client", "text", { required: true }),
          f("contact", "Contact email", "email"),
          f("phone", "Phone", "phone", { sensitive: true }),
          f("tier", "Tier", "select", { options: ["Retainer", "Project", "Prospect"] }),
          f("retainer", "Monthly retainer", "currency"),
        ]),
        m("invoices", "Invoices", "Invoice", "Receipt", [
          f("number", "Invoice #", "text", { required: true }),
          f("client", "Client", "relation", { relation: "clients" }),
          f("amount", "Amount", "currency"),
          f("due", "Due date", "date"),
          f("status", "Status", "select", { options: ["Draft", "Sent", "Paid", "Overdue"] }),
          f("taxId", "Client tax ID", "text", { sensitive: true, showInTable: false }),
        ], { pipelineField: "status", valueField: "amount" }),
      ],
    }),
  },
  {
    id: "support",
    name: "Support desk",
    description: "Triage tickets by priority and SLA, keep customer history in one place and resolve faster.",
    color: "#7C4DFF",
    icon: "LifeBuoy",
    audience: "Customer support teams",
    category: "Support",
    highlights: ["Triage board by status", "Priority and SLA due dates", "Multi-channel intake"],
    samples: [["Can't reset password", "Urgent"], ["Invoice shows wrong tax", "High"], ["CSV export fails", "Normal"], ["Add SSO for team", "Normal"], ["App slow on Android", "High"], ["Refund request #2291", "Low"]],
    keywords: ["support", "ticket", "helpdesk", "service", "complaint", "customer care"],
    build: () => ({
      modules: [
        m("tickets", "Tickets", "Ticket", "LifeBuoy", [
          f("subject", "Subject", "text", { required: true }),
          f("customer", "Customer", "relation", { relation: "customers" }),
          f("priority", "Priority", "select", { options: ["Low", "Normal", "High", "Urgent"] }),
          f("status", "Status", "select", { options: ["Open", "Pending", "On hold", "Solved"] }),
          f("channel", "Channel", "select", { options: ["Email", "Chat", "Phone", "WhatsApp", "Web form"] }),
          f("assignee", "Assignee", "text"),
          f("slaDue", "SLA due", "date"),
          f("details", "Details", "longtext", { showInTable: false }),
        ], { pipelineField: "status" }),
        m("customers", "Customers", "Customer", "Users", [
          f("name", "Name", "text", { required: true }),
          f("email", "Email", "email"),
          f("phone", "Phone", "phone", { sensitive: true }),
          f("plan", "Plan", "select", { options: ["Free", "Paid", "Enterprise"] }),
          f("company", "Company", "text"),
        ]),
      ],
    }),
  },
  {
    id: "admissions",
    name: "Admissions",
    description: "Move enquiries through counselling to enrolment, with courses, fees and guardian contacts kept secure.",
    color: "#D9A400",
    icon: "GraduationCap",
    audience: "Schools, colleges and coaching",
    category: "Education",
    highlights: ["Enquiry-to-enrolment funnel", "Counselling sessions", "Encrypted guardian contacts"],
    samples: [["Aarav Sharma · Gr 11", "₹1.4 L"], ["Diya Patel · BSc", "₹2.2 L"], ["Ishaan Nair · Gr 6", "₹85,000"], ["Meera Iyer · JEE", "₹1.1 L"], ["Kabir Singh · Gr 9", "₹92,000"], ["Sara Khan · BCom", "₹1.8 L"]],
    keywords: ["school", "college", "student", "admission", "education", "coaching", "course", "enquiry"],
    build: () => ({
      modules: [
        m("enquiries", "Enquiries", "Enquiry", "GraduationCap", [
          f("student", "Student", "text", { required: true }),
          f("guardian", "Guardian name", "text"),
          f("guardianPhone", "Guardian phone", "phone", { sensitive: true }),
          f("course", "Course", "relation", { relation: "courses" }),
          f("stage", "Stage", "select", { options: ["Enquiry", "Counselling", "Applied", "Enrolled", "Lost"] }),
          f("fee", "Fee", "currency"),
          f("source", "Source", "select", { options: ["Website", "Walk-in", "Referral", "Fair", "Social"] }),
        ], { pipelineField: "stage", valueField: "fee" }),
        m("sessions", "Counselling", "Session", "Calendar", [
          f("title", "Session", "text", { required: true }),
          f("enquiry", "Student", "relation", { relation: "enquiries" }),
          f("date", "Date", "date"),
          f("counsellor", "Counsellor", "text"),
          f("outcome", "Outcome", "select", { options: ["Scheduled", "Completed", "Follow-up", "No show"] }),
        ]),
        m("courses", "Courses", "Course", "Star", [
          f("name", "Course", "text", { required: true }),
          f("level", "Level", "select", { options: ["Grade 1–5", "Grade 6–10", "Grade 11–12", "Undergraduate", "Entrance prep"] }),
          f("fee", "Annual fee", "currency"),
          f("seats", "Seats", "number"),
        ]),
      ],
    }),
  },
  {
    id: "wholesale",
    name: "Wholesale & distribution",
    description: "Manage trade accounts, quotes and orders, and catch every reorder from repeat buyers.",
    color: "#0E7490",
    icon: "Truck",
    audience: "Distributors and wholesalers",
    category: "Operations",
    highlights: ["Quote-to-order pipeline", "Credit terms per account", "Reorder due dates"],
    samples: [["Q-1042 · Cement", "$6,750"], ["BuildRight Contractors", "$14,200"], ["Q-1045 · Steel rods", "$31,400"], ["Metro Hardware", "$22,900"], ["Apex Interiors", "$8,300"], ["Q-1051 · Floor tiles", "$4,980"]],
    keywords: ["wholesale", "distributor", "distribution", "order", "quote", "contractor", "supplier", "inventory", "reorder"],
    build: () => ({
      modules: [
        m("quotes", "Quotes", "Quote", "Receipt", [
          f("number", "Quote #", "text", { required: true }),
          f("account", "Account", "relation", { relation: "accounts" }),
          f("amount", "Amount", "currency"),
          f("status", "Status", "select", { options: ["Draft", "Sent", "Accepted", "Rejected", "Expired"] }),
          f("validUntil", "Valid until", "date"),
        ], { pipelineField: "status", valueField: "amount" }),
        m("accounts", "Accounts", "Account", "Building2", [
          f("name", "Account", "text", { required: true }),
          f("contact", "Buyer", "text"),
          f("phone", "Phone", "phone", { sensitive: true }),
          f("terms", "Payment terms", "select", { options: ["Prepaid", "Net 15", "Net 30", "Net 60"] }),
          f("creditLimit", "Credit limit", "currency"),
          f("reorderDue", "Next reorder", "date"),
          f("taxId", "Tax ID / GSTIN", "text", { sensitive: true, showInTable: false }),
        ]),
        m("orders", "Orders", "Order", "Package", [
          f("number", "Order #", "text", { required: true }),
          f("account", "Account", "relation", { relation: "accounts" }),
          f("total", "Total", "currency"),
          f("status", "Status", "select", { options: ["Confirmed", "Picking", "Dispatched", "Delivered", "Invoiced"] }),
          f("delivery", "Delivery date", "date"),
        ], { pipelineField: "status", valueField: "total" }),
      ],
    }),
  },
  {
    id: "recruiting",
    name: "Recruiting",
    description: "Open roles, a candidate pipeline and interview loops for in-house teams and staffing firms.",
    color: "#DB2777",
    icon: "UserPlus",
    audience: "HR and staffing teams",
    category: "HR",
    highlights: ["Candidate hiring board", "Interview scheduling", "Encrypted salary expectations"],
    samples: [["Priya S. · Frontend", "$120k"], ["Daniel K. · Designer", "$98k"], ["Fatima A. · Product", "$135k"], ["Leo M. · Backend", "$128k"], ["Grace H. · Data", "$140k"], ["Omar T. · Sales", "$85k"]],
    keywords: ["recruit", "hiring", "candidate", "job", "interview", "staffing", "hr", "talent"],
    build: () => ({
      modules: [
        m("candidates", "Candidates", "Candidate", "Users", [
          f("name", "Name", "text", { required: true }),
          f("job", "Role", "relation", { relation: "jobs" }),
          f("email", "Email", "email"),
          f("phone", "Phone", "phone", { sensitive: true }),
          f("stage", "Stage", "select", { options: ["Applied", "Screening", "Interview", "Offer", "Hired", "Rejected"] }),
          f("expected", "Expected salary", "currency", { sensitive: true }),
          f("resume", "Résumé link", "url", { showInTable: false }),
        ], { pipelineField: "stage" }),
        m("jobs", "Jobs", "Job", "Briefcase", [
          f("title", "Job title", "text", { required: true }),
          f("department", "Department", "select", { options: ["Engineering", "Design", "Product", "Sales", "Marketing", "Operations"] }),
          f("location", "Location", "text"),
          f("openings", "Openings", "number"),
          f("status", "Status", "select", { options: ["Draft", "Open", "On hold", "Filled"] }),
        ], { pipelineField: "status" }),
        m("interviews", "Interviews", "Interview", "Calendar", [
          f("title", "Interview", "text", { required: true }),
          f("candidate", "Candidate", "relation", { relation: "candidates" }),
          f("date", "Date", "date"),
          f("interviewer", "Interviewer", "text"),
          f("result", "Result", "select", { options: ["Scheduled", "Strong yes", "Yes", "No", "Strong no"] }),
        ]),
      ],
    }),
  },
  {
    id: "clinic",
    name: "Clinic & patients",
    description: "Patients, appointments and treatment plans for clinics and practices, with health data encrypted.",
    color: "#059669",
    icon: "Heart",
    audience: "Clinics and practices",
    category: "Healthcare",
    highlights: ["Appointment flow board", "Encrypted patient records", "Treatment plan costs"],
    samples: [["Anita Desai · Checkup", "10:30"], ["John Miller · Follow-up", "11:00"], ["Ravi Kumar · Cleaning", "11:45"], ["Emma Wilson · Consult", "14:00"], ["Arjun Rao · X-ray", "15:15"], ["Lisa Chen · Review", "16:30"]],
    keywords: ["clinic", "patient", "doctor", "hospital", "appointment", "dental", "health", "practice", "therapy"],
    build: () => ({
      modules: [
        m("appointments", "Appointments", "Appointment", "Calendar", [
          f("title", "Appointment", "text", { required: true }),
          f("patient", "Patient", "relation", { relation: "patients" }),
          f("date", "Date", "date"),
          f("practitioner", "Practitioner", "text"),
          f("status", "Status", "select", { options: ["Booked", "Checked in", "In consult", "Completed", "No show"] }),
        ], { pipelineField: "status" }),
        m("patients", "Patients", "Patient", "Heart", [
          f("name", "Name", "text", { required: true }),
          f("phone", "Phone", "phone", { sensitive: true }),
          f("dob", "Date of birth", "date", { sensitive: true }),
          f("email", "Email", "email"),
          f("history", "Medical notes", "longtext", { sensitive: true, showInTable: false }),
        ]),
        m("treatments", "Treatment plans", "Treatment plan", "Receipt", [
          f("title", "Plan", "text", { required: true }),
          f("patient", "Patient", "relation", { relation: "patients" }),
          f("cost", "Cost", "currency"),
          f("status", "Status", "select", { options: ["Proposed", "Accepted", "In progress", "Completed"] }),
        ], { pipelineField: "status", valueField: "cost" }),
      ],
    }),
  },
  {
    id: "blank",
    name: "Start blank",
    description: "One empty module. Add your own fields and pipeline.",
    color: "#0B0D12",
    icon: "Plus",
    audience: "Anyone",
    category: "Other",
    highlights: [],
    samples: [],
    keywords: [],
    build: () => ({
      modules: [m("contacts", "Contacts", "Contact", "Users", [f("name", "Name", "text", { required: true }), f("email", "Email", "email")])],
    }),
  },
];

export const template = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];

/** Offline fallback for the AI builder: pick the template that best matches the prompt. */
export function guessTemplate(prompt: string): Template {
  const p = prompt.toLowerCase();
  let best = TEMPLATES[0];
  let score = 0;
  for (const t of TEMPLATES) {
    const s = t.keywords.reduce((acc, k) => acc + (p.includes(k) ? 1 : 0), 0);
    if (s > score) [best, score] = [t, s];
  }
  return best;
}

export const ICONS = ["Users", "UserPlus", "Building2", "Handshake", "Home", "Briefcase", "FolderKanban", "Receipt", "LifeBuoy", "GraduationCap", "TrendingUp", "Package", "Calendar", "Phone", "Mail", "Star", "ShoppingCart", "Truck", "Heart", "Plus"];

export function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "crm";
}

/** Field types whose values are strings and can be encrypted at rest. */
export const ENCRYPTABLE: ReadonlySet<string> = new Set(["text", "longtext", "email", "phone", "url", "date"]);

export function keyify(s: string) {
  const k = s.toLowerCase().replace(/[^a-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : "")).replace(/^[^a-z]+/, "");
  return k.slice(0, 40) || "field";
}
