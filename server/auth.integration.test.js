import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const serverDirectory = join(dirname(fileURLToPath(import.meta.url)), "..");
let server;
let baseUrl;
let output = "";
let ownerToken;

function freePort() {
  return new Promise((resolve, reject) => {
    const socket = net.createServer();
    socket.on("error", reject);
    socket.listen(0, "127.0.0.1", () => {
      const port = socket.address().port;
      socket.close(() => resolve(port));
    });
  });
}

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Server did not start. Output:\n${output}`);
}

async function waitForEmail(subject, recipient) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const match = output
      .split("\n")
      .map((line) => line.trim())
      .find(
        (line) =>
          line.startsWith("TASKFLOW_EMAIL=") &&
          line.includes(subject) &&
          line.includes(recipient),
      );
    if (match) {
      return JSON.parse(match.slice("TASKFLOW_EMAIL=".length));
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Email not captured: ${subject}\n${output}`);
}

function tokenFromEmail(email) {
  const match = email.text.match(/token=([a-f0-9]+)/i);
  assert.ok(match, "Email should contain a token");
  return match[1];
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...options.headers,
    },
  });
  const body = await response.json();
  return { response, body };
}

before(async () => {
  const port = await freePort();
  baseUrl = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["index.js"], {
    cwd: serverDirectory,
    env: {
      ...process.env,
      PORT: String(port),
      USE_MEMORY_DB: "true",
      JWT_SECRET: "integration-test-secret",
      EMAIL_MODE: "console",
      NODE_ENV: "test",
      APP_URL: "http://localhost:5173",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (data) => {
    output += data.toString();
  });
  server.stderr.on("data", (data) => {
    output += data.toString();
  });
  await waitForServer();
});

after(() => {
  server?.kill();
});

test("member registration, owner bootstrap, verification, and owner-only registration", async () => {
  const memberEmail = "member@example.test";
  const memberRegistered = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Member",
      email: memberEmail,
      password: "password123",
      role: "member",
    }),
  });
  assert.equal(memberRegistered.response.status, 201);

  const ownerEmail = "member@example.test";
  output = "";
  const registered = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Member",
      email: ownerEmail,
      password: "password123",
      role: "owner",
    }),
  });
  assert.equal(registered.response.status, 201);
  assert.equal(registered.body.verificationRequired, true);

  const verificationEmail = await waitForEmail(
    "Verify your TaskFlow email",
    ownerEmail,
  );
  const verificationToken = tokenFromEmail(verificationEmail);
  const verified = await request("/api/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token: verificationToken }),
  });
  assert.equal(verified.response.status, 200);

  const login = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: ownerEmail,
      password: "password123",
      role: "owner",
    }),
  });
  assert.equal(login.response.status, 200);
  assert.equal(login.body.user.role, "owner");
  ownerToken = login.body.token;

  const secondOwner = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Second Owner",
      email: "second-owner@example.test",
      password: "password123",
      role: "owner",
    }),
  });
  assert.equal(secondOwner.response.status, 403);

});

test("member verification and password reset", async () => {
  const memberEmail = "reset-member@example.test";
  const registered = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Reset Member",
      email: memberEmail,
      password: "password123",
      role: "member",
    }),
  });
  assert.equal(registered.response.status, 201);

  const ownerProject = await request("/api/projects", {
    method: "POST",
    headers: { authorization: `Bearer ${ownerToken}` },
    body: JSON.stringify({
      name: "Owner Project",
      description: "Visible to Owner",
    }),
  });
  assert.equal(ownerProject.response.status, 201);

  const memberProject = await request("/api/projects", {
    method: "POST",
    headers: { authorization: `Bearer ${ownerToken}` },
    body: JSON.stringify({
      name: "Member Project",
      description: "Visible to Member",
    }),
  });
  assert.equal(memberProject.response.status, 201);

  const ownerTask = await request("/api/tasks", {
    method: "POST",
    headers: { authorization: `Bearer ${ownerToken}` },
    body: JSON.stringify({
      title: "Assigned to reset member",
      assignee_id: 2,
      project_id: memberProject.body.project.id,
    }),
  });
  assert.equal(ownerTask.response.status, 201);
  const unverifiedLogin = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: memberEmail,
      password: "password123",
      role: "member",
    }),
  });
  assert.equal(unverifiedLogin.response.status, 403);

  const verificationEmail = await waitForEmail(
    "Verify your TaskFlow email",
    memberEmail,
  );
  const verified = await request("/api/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token: tokenFromEmail(verificationEmail) }),
  });
  assert.equal(verified.response.status, 200);

  const forgot = await request("/api/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email: memberEmail }),
  });
  assert.equal(forgot.response.status, 200);

  const resetEmail = await waitForEmail(
    "Reset your TaskFlow password",
    memberEmail,
  );
  const reset = await request("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({
      token: tokenFromEmail(resetEmail),
      password: "new-password123",
    }),
  });
  assert.equal(reset.response.status, 200);

  const login = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: memberEmail,
      password: "new-password123",
      role: "member",
    }),
  });
  assert.equal(login.response.status, 200);

  const memberToken = login.body.token;
  const ownProject = await request("/api/projects", {
    method: "POST",
    headers: { authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({
      name: "Member Own Project",
      description: "Created by member",
    }),
  });
  assert.equal(ownProject.response.status, 201);

  const memberTasks = await request("/api/tasks", {
    headers: { authorization: `Bearer ${memberToken}` },
  });
  assert.equal(memberTasks.response.status, 200);
  assert.equal(memberTasks.body.tasks.length, 1);
  assert.equal(memberTasks.body.tasks[0].title, "Assigned to reset member");

  const memberProjects = await request("/api/projects", {
    headers: { authorization: `Bearer ${memberToken}` },
  });
  assert.equal(memberProjects.response.status, 200);
  assert.equal(memberProjects.body.projects.length, 1);
  assert.equal(memberProjects.body.projects[0].name, "Member Own Project");

  const ownerProjects = await request("/api/projects", {
    headers: { authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(ownerProjects.response.status, 200);
  assert.equal(ownerProjects.body.projects.length, 3);
});
