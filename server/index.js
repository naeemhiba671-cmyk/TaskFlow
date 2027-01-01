import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import pg from "pg";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import rateLimit from "express-rate-limit";
import { randomBytes, createHash } from "crypto";
import { readFileSync } from "fs";
import pgMem from "pg-mem";

dotenv.config();

const app = express();
const memoryDb = process.env.USE_MEMORY_DB === "true";
const jwtSecret = process.env.JWT_SECRET;
const databaseUrl = process.env.DATABASE_URL;
const appUrl = process.env.APP_URL || "http://localhost:5173";
const emailMode = process.env.EMAIL_MODE || "console";

if (!jwtSecret) throw new Error("JWT_SECRET is required.");
if (process.env.NODE_ENV === "production" && emailMode === "console") {
  throw new Error("EMAIL_MODE=console is not allowed in production.");
}
if (
  emailMode !== "console" &&
  emailMode !== "smtp"
) {
  throw new Error("EMAIL_MODE must be console or smtp.");
}
if (emailMode === "smtp" && !process.env.SMTP_HOST) {
  throw new Error("SMTP_HOST is required when EMAIL_MODE=smtp.");
}
if (memoryDb && process.env.NODE_ENV === "production") {
  throw new Error("USE_MEMORY_DB=true is not allowed in production.");
}
if (!memoryDb && !databaseUrl) {
  throw new Error("DATABASE_URL is required when USE_MEMORY_DB is false.");
}

let pool;
let q;

if (memoryDb) {
  const db = pgMem.newDb();
  db.public.none(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  pool = new (db.adapters.createPg().Pool)();
  q = (sql, values = []) =>
    pool.query(pgMem.replaceQueryArgs$(sql, values));
} else {
  pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes("localhost")
      ? false
      : { rejectUnauthorized: false },
  });
  q = (sql, values = []) => pool.query(sql, values);
}

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  }),
);
app.use(express.json({ limit: "20kb" }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/auth", authLimiter);

const asyncRoute = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

const tokenFor = (user) =>
  jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    jwtSecret,
    { expiresIn: "7d" },
  );

const auth = (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const token = header.replace(/^Bearer\s+/i, "");
    if (!token) throw new Error("Missing token");
    req.user = jwt.verify(token, jwtSecret);
    next();
  } catch {
    res.status(401).json({ message: "Please log in again." });
  }
};

const ownerOnly = (req, res, next) =>
  req.user.role === "owner"
    ? next()
    : res.status(403).json({ message: "Owner permission required." });

const hashToken = (token) =>
  createHash("sha256").update(token).digest("hex");

const verificationUrlFor = (token) =>
  `${appUrl}/verify-email?token=${encodeURIComponent(token)}`;

const passwordResetUrlFor = (token) =>
  `${appUrl}/reset-password?token=${encodeURIComponent(token)}`;

const emailTransport =
  emailMode === "smtp"
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === "true",
        auth:
          process.env.SMTP_USER && process.env.SMTP_PASS
            ? {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS,
              }
            : undefined,
      })
    : null;

async function sendEmail({ to, subject, text }) {
  if (emailMode === "console") {
    console.log(
      `TASKFLOW_EMAIL=${JSON.stringify({ to, subject, text })}`,
    );
    return;
  }
  if (!emailTransport) {
    throw new Error("SMTP email delivery is not configured.");
  }
  await emailTransport.sendMail({
    from: process.env.EMAIL_FROM || "TaskFlow <no-reply@taskflow.local>",
    to,
    subject,
    text,
  });
}

async function sendVerificationEmail(user, token) {
  const url = verificationUrlFor(token);
  await sendEmail({
    to: user.email,
    subject: "Verify your TaskFlow email",
    text: `Welcome to TaskFlow. Verify your email by opening this link:\n\n${url}\n\nThis link expires in 24 hours.`,
  });
}

async function sendPasswordResetEmail(user, token) {
  const url = passwordResetUrlFor(token);
  await sendEmail({
    to: user.email,
    subject: "Reset your TaskFlow password",
    text: `Reset your password by opening this link:\n\n${url}\n\nThis link expires in 30 minutes.`,
  });
}

app.get(
  "/",
  (_req, res) =>
    res.json({
      name: "TaskFlow API",
      status: "running",
      health: "/api/health",
    }),
);

app.get(
  "/api/health",
  asyncRoute(async (_req, res) => {
    try {
      await q("SELECT 1");
      res.json({ status: "ok", database: "connected" });
    } catch {
      res.status(503).json({ status: "database unavailable" });
    }
  }),
);

app.post(
  "/api/auth/register",
  asyncRoute(async (req, res) => {
    const { name, email, password, role } = req.body;
    if (!name?.trim() || !email || !password) {
      return res
        .status(400)
        .json({ message: "Name, email and password are required." });
    }
    if (password.length < 8) {
      return res
        .status(400)
        .json({ message: "Password must be at least 8 characters." });
    }
    if (role && !["owner", "member"].includes(role)) {
      return res.status(400).json({ message: "Invalid account role." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await q(
      "SELECT id,name,email,password_hash,role,email_verified FROM users WHERE email=$1",
      [
      normalizedEmail,
      ],
    );

    const ownerCount = +(
      await q("SELECT COUNT(*)::int n FROM users WHERE role='owner'")
    ).rows[0].n;
    if (role === "owner" && ownerCount > 0) {
      return res
        .status(403)
        .json({ message: "Owner registration is only available for bootstrap." });
    }
    const count = +(await q("SELECT COUNT(*)::int n FROM users")).rows[0].n;
    if (existing.rowCount) {
      const existingUser = existing.rows[0];
      if (
        role !== "owner" ||
        ownerCount > 0 ||
        existingUser.role === "owner" ||
        !await bcrypt.compare(password, existingUser.password_hash)
      ) {
        return res.status(409).json({ message: "Email already registered." });
      }

      const verificationToken = randomBytes(32).toString("hex");
      const verificationHash = hashToken(verificationToken);
      await q(
        `UPDATE users SET role='owner',email_verified=false,
          verification_token_hash=$1,
          verification_expires_at=NOW()+INTERVAL '24 hours'
         WHERE id=$2`,
        [verificationHash, existingUser.id],
      );
      try {
        await sendVerificationEmail(existingUser, verificationToken);
      } catch (error) {
        await q(
          `UPDATE users SET role='member',email_verified=$1,
            verification_token_hash=NULL,verification_expires_at=NULL
           WHERE id=$2`,
          [existingUser.email_verified, existingUser.id],
        );
        console.error(error);
        return res
          .status(503)
          .json({ message: "Verification email could not be sent." });
      }
      return res.status(201).json({
        message: "Owner bootstrap completed. Check your email to verify it.",
        verificationRequired: true,
        ...(emailMode === "console" && process.env.NODE_ENV !== "production"
          ? { verificationUrl: verificationUrlFor(verificationToken) }
          : {}),
      });
    }

    const assignedRole = role === "owner" || (count === 0 && !role)
      ? "owner"
      : "member";
    const passwordHash = await bcrypt.hash(password, 12);
    const verificationToken = randomBytes(32).toString("hex");
    const verificationHash = hashToken(verificationToken);
    const user = (
      await q(
        `INSERT INTO users(
          name,email,password_hash,role,email_verified,
          verification_token_hash,verification_expires_at
        ) VALUES($1,$2,$3,$4,false,$5,NOW()+INTERVAL '24 hours')
        RETURNING id,name,email,role`,
        [name.trim(), normalizedEmail, passwordHash, assignedRole, verificationHash],
      )
    ).rows[0];

    try {
      await sendVerificationEmail(user, verificationToken);
    } catch (error) {
      await q("DELETE FROM users WHERE id=$1", [user.id]);
      console.error(error);
      return res
        .status(503)
        .json({ message: "Verification email could not be sent." });
    }

    res.status(201).json({
      message: "Account created. Check your email to verify it.",
      verificationRequired: true,
      ...(emailMode === "console" && process.env.NODE_ENV !== "production"
        ? { verificationUrl: verificationUrlFor(verificationToken) }
        : {}),
    });
  }),
);

app.post(
  "/api/auth/login",
  asyncRoute(async (req, res) => {
    const requestedRole = req.body.role;
    if (
      requestedRole &&
      !["owner", "member"].includes(requestedRole)
    ) {
      return res.status(400).json({ message: "Invalid login role." });
    }
    const user = (
      await q("SELECT * FROM users WHERE email=$1", [
        req.body.email?.trim().toLowerCase(),
      ])
    ).rows[0];
    if (
      !user ||
      !await bcrypt.compare(req.body.password || "", user.password_hash) ||
      (requestedRole && user.role !== requestedRole)
    ) {
      return res
        .status(401)
        .json({ message: "Incorrect email, password or login role." });
    }
    if (!user.email_verified) {
      return res
        .status(403)
        .json({ message: "Please verify your email before signing in." });
    }
    const publicUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    res.json({ user: publicUser, token: tokenFor(publicUser) });
  }),
);

app.post(
  "/api/auth/verify-email",
  asyncRoute(async (req, res) => {
    const token = req.body.token;
    if (!token) return res.status(400).json({ message: "Token is required." });
    const result = await q(
      `UPDATE users SET email_verified=true,
        verification_token_hash=NULL,verification_expires_at=NULL
       WHERE verification_token_hash=$1
         AND verification_expires_at>NOW()
       RETURNING id`,
      [hashToken(token)],
    );
    if (!result.rowCount) {
      return res.status(400).json({ message: "Verification link is invalid or expired." });
    }
    res.json({ message: "Email verified. You can now sign in." });
  }),
);

app.post(
  "/api/auth/resend-verification",
  asyncRoute(async (req, res) => {
    const email = req.body.email?.trim().toLowerCase();
    const user = (
      await q(
        "SELECT id,name,email,email_verified FROM users WHERE email=$1",
        [email],
      )
    ).rows[0];
    let verificationToken;
    if (user && !user.email_verified) {
      verificationToken = randomBytes(32).toString("hex");
      await q(
        `UPDATE users SET verification_token_hash=$1,
          verification_expires_at=NOW()+INTERVAL '24 hours'
         WHERE id=$2`,
        [hashToken(verificationToken), user.id],
      );
      await sendVerificationEmail(user, verificationToken);
    }
    res.json({
      message:
        "If that account needs verification, a new email has been sent.",
      ...(emailMode === "console" &&
      process.env.NODE_ENV !== "production" &&
      user &&
      !user.email_verified
        ? { verificationUrl: verificationUrlFor(verificationToken) }
        : {}),
    });
  }),
);

app.post(
  "/api/auth/forgot-password",
  asyncRoute(async (req, res) => {
    const email = req.body.email?.trim().toLowerCase();
    const user = (
      await q("SELECT id,name,email FROM users WHERE email=$1", [email])
    ).rows[0];
    if (user) {
      const token = randomBytes(32).toString("hex");
      await q(
        `UPDATE users SET password_reset_token_hash=$1,
          password_reset_expires_at=NOW()+INTERVAL '30 minutes'
         WHERE id=$2`,
        [hashToken(token), user.id],
      );
      await sendPasswordResetEmail(user, token);
    }
    res.json({
      message:
        "If that account exists, password reset instructions have been sent.",
    });
  }),
);

app.post(
  "/api/auth/reset-password",
  asyncRoute(async (req, res) => {
    const { token, password } = req.body;
    if (!token || !password || password.length < 8) {
      return res
        .status(400)
        .json({ message: "A valid token and 8-character password are required." });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await q(
      `UPDATE users SET password_hash=$1,
        password_reset_token_hash=NULL,password_reset_expires_at=NULL
       WHERE password_reset_token_hash=$2
         AND password_reset_expires_at>NOW()
       RETURNING id`,
      [passwordHash, hashToken(token)],
    );
    if (!result.rowCount) {
      return res
        .status(400)
        .json({ message: "Reset link is invalid or expired." });
    }
    res.json({ message: "Password updated. You can now sign in." });
  }),
);

app.get(
  "/api/auth/me",
  auth,
  asyncRoute(async (req, res) => {
    const user = (
      await q("SELECT id,name,email,role FROM users WHERE id=$1", [
        req.user.id,
      ])
    ).rows[0];
    user
      ? res.json({ user })
      : res.status(404).json({ message: "User not found." });
  }),
);

app.get(
  "/api/dashboard",
  auth,
  asyncRoute(async (req, res) => {
    const isOwner = req.user.role === "owner";
    const scope = isOwner ? "" : " WHERE creator_id=$1 OR assignee_id=$1";
    const projectScope = isOwner ? "" : " WHERE owner_id=$1";
    const values = isOwner ? [] : [req.user.id];
    const [projects, tasks, members, recent] = await Promise.all([
      q(`SELECT COUNT(*)::int total FROM projects${projectScope}`, values),
      q(
        `SELECT COUNT(*)::int total,
          COUNT(*) FILTER(WHERE status='todo')::int todo,
          COUNT(*) FILTER(WHERE status='in_progress')::int in_progress,
          COUNT(*) FILTER(WHERE status='done')::int done FROM tasks${scope}`,
        values,
      ),
      q(
        isOwner
          ? "SELECT COUNT(*)::int total FROM users"
          : "SELECT 1::int total",
      ),
      q(
        `SELECT t.*,p.name project_name,u.name assignee_name
         FROM tasks t
         LEFT JOIN projects p ON p.id=t.project_id
         LEFT JOIN users u ON u.id=t.assignee_id
         ${isOwner ? "" : "WHERE t.creator_id=$1 OR t.assignee_id=$1"}
         ORDER BY t.created_at DESC LIMIT 6`,
        values,
      ),
    ]);
    res.json({
      projects: projects.rows[0],
      tasks: tasks.rows[0],
      members: members.rows[0],
      recent: recent.rows,
      scope: req.user.role,
    });
  }),
);

app.get(
  "/api/projects",
  auth,
  asyncRoute(async (req, res) => {
    const isOwner = req.user.role === "owner";
    const projects = await q(
      `SELECT * FROM projects
       ${isOwner ? "" : "WHERE owner_id=$1"}
       ORDER BY created_at DESC`,
      isOwner ? [] : [req.user.id],
    );
    const tasks = await q(
      "SELECT project_id,status FROM tasks WHERE project_id IS NOT NULL",
    );
    const counts = new Map();
    for (const task of tasks.rows) {
      const current = counts.get(task.project_id) || {
        task_count: 0,
        completed_count: 0,
      };
      current.task_count += 1;
      if (task.status === "done") current.completed_count += 1;
      counts.set(task.project_id, current);
    }
    res.json({
      projects: projects.rows.map((project) => ({
        ...project,
        task_count: counts.get(project.id)?.task_count || 0,
        completed_count: counts.get(project.id)?.completed_count || 0,
      })),
    });
  }),
);

app.post(
  "/api/projects",
  auth,
  asyncRoute(async (req, res) => {
    if (!req.body.name?.trim()) {
      return res.status(400).json({ message: "Project name required." });
    }
    const result = await q(
      `INSERT INTO projects(name,description,color,owner_id)
       VALUES($1,$2,$3,$4) RETURNING *`,
      [
        req.body.name.trim(),
        req.body.description || "",
        req.body.color || "#7567E8",
        req.user.id,
      ],
    );
    res.status(201).json({ project: result.rows[0] });
  }),
);

app.patch(
  "/api/projects/:id",
  auth,
  asyncRoute(async (req, res) => {
    const project = (
      await q("SELECT owner_id FROM projects WHERE id=$1", [req.params.id])
    ).rows[0];
    if (!project) {
      return res.status(404).json({ message: "Project not found." });
    }
    if (
      req.user.role !== "owner" &&
      project.owner_id !== req.user.id
    ) {
      return res.status(403).json({ message: "Not allowed." });
    }
    const { name, description, color } = req.body;
    const result = await q(
      `UPDATE projects SET name=COALESCE($1,name),
        description=COALESCE($2,description),color=COALESCE($3,color)
       WHERE id=$4 RETURNING *`,
      [name || null, description ?? null, color ?? null, req.params.id],
    );
    result.rowCount
      ? res.json({ project: result.rows[0] })
      : res.status(404).json({ message: "Project not found." });
  }),
);

app.delete(
  "/api/projects/:id",
  auth,
  asyncRoute(async (req, res) => {
    const project = (
      await q("SELECT owner_id FROM projects WHERE id=$1", [req.params.id])
    ).rows[0];
    if (!project) {
      return res.status(404).json({ message: "Project not found." });
    }
    if (
      req.user.role !== "owner" &&
      project.owner_id !== req.user.id
    ) {
      return res.status(403).json({ message: "Not allowed." });
    }
    const result = await q("DELETE FROM projects WHERE id=$1", [
      req.params.id,
    ]);
    res.json({ deleted: result.rowCount > 0 });
  }),
);

app.get(
  "/api/tasks",
  auth,
  asyncRoute(async (req, res) => {
    const isOwner = req.user.role === "owner";
    const result = await q(
      `SELECT t.*,p.name project_name,u.name assignee_name
       FROM tasks t
       LEFT JOIN projects p ON p.id=t.project_id
       LEFT JOIN users u ON u.id=t.assignee_id
       ${isOwner ? "" : "WHERE t.creator_id=$1 OR t.assignee_id=$1"}
       ORDER BY t.created_at DESC`,
      isOwner ? [] : [req.user.id],
    );
    res.json({ tasks: result.rows });
  }),
);

app.post(
  "/api/tasks",
  auth,
  asyncRoute(async (req, res) => {
    const body = req.body;
    if (!body.title?.trim()) {
      return res.status(400).json({ message: "Task title required." });
    }
    if (
      req.user.role !== "owner" &&
      body.assignee_id &&
      +body.assignee_id !== req.user.id
    ) {
      return res
        .status(403)
        .json({ message: "Members can only assign tasks to themselves." });
    }
    if (body.project_id) {
      const project = (
        await q("SELECT owner_id FROM projects WHERE id=$1", [
          body.project_id,
        ])
      ).rows[0];
      if (
        !project ||
        (req.user.role !== "owner" && project.owner_id !== req.user.id)
      ) {
        return res
          .status(403)
          .json({ message: "You cannot use this project." });
      }
    }
    const result = await q(
      `INSERT INTO tasks(
        title,description,status,priority,due_date,
        project_id,assignee_id,creator_id
       ) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        body.title.trim(),
        body.description || "",
        body.status || "todo",
        body.priority || "medium",
        body.due_date || null,
        body.project_id || null,
        body.assignee_id || null,
        req.user.id,
      ],
    );
    res.status(201).json({ task: result.rows[0] });
  }),
);

app.patch(
  "/api/tasks/:id",
  auth,
  asyncRoute(async (req, res) => {
    const old = (
      await q("SELECT * FROM tasks WHERE id=$1", [req.params.id])
    ).rows[0];
    if (!old) return res.status(404).json({ message: "Task not found." });
    if (
      old.creator_id !== req.user.id &&
      old.assignee_id !== req.user.id &&
      req.user.role !== "owner"
    ) {
      return res.status(403).json({ message: "Not allowed." });
    }
    const body = req.body;
    if (
      req.user.role !== "owner" &&
      body.assignee_id &&
      +body.assignee_id !== req.user.id
    ) {
      return res
        .status(403)
        .json({ message: "Members can only assign tasks to themselves." });
    }
    if (body.project_id) {
      const project = (
        await q("SELECT owner_id FROM projects WHERE id=$1", [
          body.project_id,
        ])
      ).rows[0];
      if (
        !project ||
        (req.user.role !== "owner" && project.owner_id !== req.user.id)
      ) {
        return res
          .status(403)
          .json({ message: "You cannot use this project." });
      }
    }
    const result = await q(
      `UPDATE tasks SET title=$1,description=$2,status=$3,priority=$4,
        due_date=$5,project_id=$6,assignee_id=$7,updated_at=NOW()
       WHERE id=$8 RETURNING *`,
      [
        body.title ?? old.title,
        body.description ?? old.description,
        body.status ?? old.status,
        body.priority ?? old.priority,
        body.due_date === undefined ? old.due_date : body.due_date || null,
        body.project_id === undefined
          ? old.project_id
          : body.project_id || null,
        body.assignee_id === undefined
          ? old.assignee_id
          : body.assignee_id || null,
        req.params.id,
      ],
    );
    res.json({ task: result.rows[0] });
  }),
);

app.delete(
  "/api/tasks/:id",
  auth,
  asyncRoute(async (req, res) => {
    const old = (
      await q("SELECT creator_id FROM tasks WHERE id=$1", [req.params.id])
    ).rows[0];
    if (!old) return res.status(404).json({ message: "Task not found." });
    if (
      old.creator_id !== req.user.id &&
      old.assignee_id !== req.user.id &&
      req.user.role !== "owner"
    ) {
      return res.status(403).json({ message: "Not allowed." });
    }
    await q("DELETE FROM tasks WHERE id=$1", [req.params.id]);
    res.json({ deleted: true });
  }),
);

app.get(
  "/api/team",
  auth,
  asyncRoute(async (req, res) => {
    const role = req.user.role;
    const userSql =
      role === "owner"
        ? "SELECT id,name,email,role FROM users ORDER BY created_at"
        : "SELECT id,name,email,role FROM users WHERE id=$1";
    const [users, tasks] = await Promise.all([
      q(userSql, role === "member" ? [req.user.id] : []),
      q(
        "SELECT id,title,status,assignee_id FROM tasks WHERE assignee_id IS NOT NULL",
      ),
    ]);
    const visibleIds = new Set(users.rows.map((user) => user.id));
    const work = new Map();
    for (const task of tasks.rows) {
      if (!visibleIds.has(task.assignee_id)) continue;
      const items = work.get(task.assignee_id) || [];
      items.push({
        id: task.id,
        title: task.title,
        status: task.status,
      });
      work.set(task.assignee_id, items);
    }
    const members = users.rows.map((user) => {
      const assignedWork = work.get(user.id) || [];
      return {
        ...user,
        assigned_tasks: assignedWork.length,
        tasks: assignedWork,
      };
    });
    res.json({
      members,
      scope: role,
      total_members: members.length,
    });
  }),
);

app.patch(
  "/api/team/:id/role",
  auth,
  ownerOnly,
  asyncRoute(async (req, res) => {
    if (!["owner", "member"].includes(req.body.role)) {
      return res.status(400).json({ message: "Invalid role." });
    }
    if (+req.params.id === req.user.id) {
      return res.status(400).json({ message: "Cannot change your own role." });
    }
    const result = await q(
      "UPDATE users SET role=$1 WHERE id=$2 RETURNING id,name,email,role",
      [req.body.role, req.params.id],
    );
    result.rowCount
      ? res.json({ member: result.rows[0] })
      : res.status(404).json({ message: "Member not found." });
  }),
);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: "Unexpected server error." });
});

async function start() {
  if (!memoryDb) {
    const migrations = [
      "./migrations/001_auth_security.sql",
      "./migrations/002_remove_manager_role.sql",
    ];
    for (const migrationPath of migrations) {
      await q(
        readFileSync(new URL(migrationPath, import.meta.url), "utf8"),
      );
    }
  }
  app.listen(process.env.PORT || 5000, () =>
    console.log(
      `TaskFlow API ready on port ${process.env.PORT || 5000}${memoryDb ? " (in-memory database)" : ""}`,
    ),
  );
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
