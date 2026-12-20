const request = require("supertest");
const jwt = require("jsonwebtoken");
const { app } = require("../app");
const pool = require("./setup");

let organizationA;
let organizationB;
let adminA;
let adminB;
let soundUserA;
let tokenA;
let tokenB;
let soundTokenA;
let sourceEventA;
let sourceEventB;
let sourceSegmentIds;

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const asTeams = (teams) =>
  Array.isArray(teams) ? teams : teams.replace(/[{}]/g, "").split(",").filter(Boolean);

beforeAll(async () => {
  const suffix = Date.now();
  const organizations = await pool.query(
    `INSERT INTO organizations (name, slug, invite_code)
     VALUES ($1, $2, $3), ($4, $5, $6)
     RETURNING id`,
    [
      "Template Org A",
      `template-org-a-${suffix}`,
      `TEMPLATEA${suffix}`,
      "Template Org B",
      `template-org-b-${suffix}`,
      `TEMPLATEB${suffix}`,
    ],
  );
  [organizationA, organizationB] = organizations.rows.map((row) => row.id);

  const users = await pool.query(
    `INSERT INTO users (name, password_hash, role, organization_id, username)
     VALUES ('Template Admin A', 'x', 'admin', $1, $2),
            ('Template Admin B', 'x', 'admin', $3, $4),
            ('Template Sound A', 'x', 'sound', $1, $5)
     RETURNING id`,
    [organizationA, `template-admin-a-${suffix}`, organizationB, `template-admin-b-${suffix}`, `template-sound-a-${suffix}`],
  );
  [adminA, adminB, soundUserA] = users.rows.map((row) => row.id);

  tokenA = jwt.sign(
    { id: adminA, role: "admin", organization_id: organizationA, username: `template-admin-a-${suffix}` },
    process.env.JWT_SECRET,
  );
  tokenB = jwt.sign(
    { id: adminB, role: "admin", organization_id: organizationB, username: `template-admin-b-${suffix}` },
    process.env.JWT_SECRET,
  );
  soundTokenA = jwt.sign(
    { id: soundUserA, role: "sound", organization_id: organizationA, username: `template-sound-a-${suffix}` },
    process.env.JWT_SECRET,
  );

  const events = await pool.query(
    `INSERT INTO events (title, event_date, created_by, organization_id)
     VALUES ('Source A', NOW(), $1, $2), ('Source B', NOW() + INTERVAL '1 second', $3, $4)
     RETURNING id`,
    [adminA, organizationA, adminB, organizationB],
  );
  [sourceEventA, sourceEventB] = events.rows.map((row) => row.id);

  const segments = await pool.query(
    `INSERT INTO event_segments (event_id, title, type, duration_minutes, notes, order_index)
     VALUES ($1, 'Opening worship', 'praise_worship', 20, 'Start with the opening song', 0),
            ($1, 'Prayer', 'prayer', 10, NULL, 1)
     RETURNING id`,
    [sourceEventA],
  );
  sourceSegmentIds = segments.rows.map((row) => row.id);
  await pool.query(
    `INSERT INTO segment_teams (segment_id, team)
     VALUES ($1, 'sound'), ($1, 'media'), ($2, 'lighting')`,
    sourceSegmentIds,
  );

  await pool.query(
    `INSERT INTO event_segments (event_id, title, type, duration_minutes, notes, order_index)
     VALUES ($1, 'Org B segment', 'announcements', 5, NULL, 0)`,
    [sourceEventB],
  );
});

afterAll(async () => {
  const templatesTable = await pool.query(
    "SELECT to_regclass('public.service_templates') IS NOT NULL AS exists",
  );
  if (templatesTable.rows[0].exists) {
    await pool.query(
      "DELETE FROM service_templates WHERE organization_id IN ($1, $2)",
      [organizationA, organizationB],
    );
  }
  await pool.query(
    "DELETE FROM events WHERE organization_id IN ($1, $2)",
    [organizationA, organizationB],
  );
  await pool.query(
    "DELETE FROM users WHERE organization_id IN ($1, $2)",
    [organizationA, organizationB],
  );
  await pool.query(
    "DELETE FROM organizations WHERE id IN ($1, $2)",
    [organizationA, organizationB],
  );
  await pool.end();
});

describe("service templates", () => {
  test("saves a run sheet and copies independent segments into new events", async () => {
    const saved = await request(app)
      .post(`/api/events/${sourceEventA}/template`)
      .set(auth(tokenA))
      .send({ name: "Sunday service" });

    expect(saved.status).toBe(201);
    expect(saved.body.name).toBe("Sunday service");

    const templates = await request(app)
      .get("/api/events/templates")
      .set(auth(tokenA));
    expect(templates.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: saved.body.id, name: "Sunday service" }),
      ]),
    );

    const firstEvent = await request(app)
      .post("/api/events")
      .set(auth(tokenA))
      .send({
        title: "First templated service",
        event_date: new Date(Date.now() + 60_000).toISOString(),
        priority: "medium",
        template_id: saved.body.id,
      });
    expect(firstEvent.status).toBe(201);

    const firstSegmentsResponse = await request(app)
      .get(`/api/events/${firstEvent.body.id}/segments`)
      .set(auth(tokenA));
    const firstSegments = firstSegmentsResponse.body;
    expect(firstSegments).toHaveLength(2);
    expect(firstSegments.map(({ title, type, duration_minutes, notes, order_index }) => ({
      title, type, duration_minutes, notes, order_index,
    }))).toEqual([
      {
        title: "Opening worship",
        type: "praise_worship",
        duration_minutes: 20,
        notes: "Start with the opening song",
        order_index: 0,
      },
      {
        title: "Prayer",
        type: "prayer",
        duration_minutes: 10,
        notes: null,
        order_index: 1,
      },
    ]);
    expect(firstSegments[0].id).not.toBe(sourceSegmentIds[0]);
    expect(asTeams(firstSegments[0].teams).sort()).toEqual(["media", "sound"]);
    expect(asTeams(firstSegments[1].teams)).toEqual(["lighting"]);

    const edited = await request(app)
      .put(`/api/events/${firstEvent.body.id}/segments/${firstSegments[0].id}`)
      .set(auth(tokenA))
      .send({
        title: "Edited copy",
        type: "preaching",
        duration_minutes: 25,
        notes: "Changed only on this service",
        order_index: 0,
      });
    expect(edited.status).toBe(200);

    const secondEvent = await request(app)
      .post("/api/events")
      .set(auth(tokenA))
      .send({
        title: "Second templated service",
        event_date: new Date(Date.now() + 120_000).toISOString(),
        priority: "medium",
        template_id: saved.body.id,
      });
    expect(secondEvent.status).toBe(201);

    const secondSegments = await request(app)
      .get(`/api/events/${secondEvent.body.id}/segments`)
      .set(auth(tokenA));
    expect(secondSegments.body[0].title).toBe("Opening worship");
    expect(secondSegments.body[0].type).toBe("praise_worship");
    expect(asTeams(secondSegments.body[0].teams).sort()).toEqual(["media", "sound"]);
  });

  test("keeps templates organization-scoped and rejects cross-organization use", async () => {
    const saved = await request(app)
      .post(`/api/events/${sourceEventB}/template`)
      .set(auth(tokenB))
      .send({ name: "Org B service" });
    expect(saved.status).toBe(201);

    const templatesA = await request(app)
      .get("/api/events/templates")
      .set(auth(tokenA));
    expect(templatesA.body.some((template) => template.id === saved.body.id)).toBe(false);

    const before = await pool.query(
      "SELECT COUNT(*)::int AS count FROM events WHERE organization_id = $1",
      [organizationA],
    );
    const response = await request(app)
      .post("/api/events")
      .set(auth(tokenA))
      .send({
        title: "Should not be created",
        event_date: new Date(Date.now() + 180_000).toISOString(),
        priority: "medium",
        template_id: saved.body.id,
      });
    const after = await pool.query(
      "SELECT COUNT(*)::int AS count FROM events WHERE organization_id = $1",
      [organizationA],
    );

    expect(response.status).toBe(404);
    expect(after.rows[0].count).toBe(before.rows[0].count);
  });

  test("allows only admins to save a service as a template", async () => {
    const response = await request(app)
      .post(`/api/events/${sourceEventA}/template`)
      .set(auth(soundTokenA))
      .send({ name: "Unauthorized template" });

    expect(response.status).toBe(403);
  });
});
