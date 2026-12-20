const pool = require("../config/db");

exports.getServiceTemplates = async (req, res) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "Forbidden" });
  }

  try {
    const result = await pool.query(
      `SELECT st.id, st.name, st.created_at, COUNT(ts.id)::int AS segment_count
       FROM service_templates st
       LEFT JOIN template_segments ts ON ts.template_id = st.id
       WHERE st.organization_id = $1
       GROUP BY st.id
       ORDER BY st.created_at DESC, st.name ASC`,
      [req.organization_id],
    );
    res.json(result.rows);
  } catch (err) {
    console.error("getServiceTemplates error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

exports.createServiceTemplate = async (req, res) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "Forbidden" });
  }

  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  if (!name || name.length > 255) {
    return res.status(400).json({ message: "Template name is required and must be 255 characters or fewer" });
  }

  let client;
  let transactionOpen = false;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    transactionOpen = true;

    const event = await client.query(
      "SELECT id FROM events WHERE id = $1 AND organization_id = $2",
      [req.params.id, req.organization_id],
    );
    if (event.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionOpen = false;
      return res.status(404).json({ message: "Event not found" });
    }

    const segments = await client.query(
      `SELECT es.id, es.title, es.type, es.duration_minutes, es.notes, es.order_index,
         COALESCE(
           json_agg(st.team) FILTER (WHERE st.team IS NOT NULL),
           '[]'::json
         ) AS teams
       FROM event_segments es
       LEFT JOIN segment_teams st ON st.segment_id = es.id
       WHERE es.event_id = $1
       GROUP BY es.id
       ORDER BY es.order_index ASC`,
      [req.params.id],
    );
    if (segments.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionOpen = false;
      return res.status(400).json({ message: "Add at least one segment before saving a template" });
    }

    const template = await client.query(
      `INSERT INTO service_templates (organization_id, name, created_by)
       VALUES ($1, $2, $3)
       RETURNING id, name, created_at`,
      [req.organization_id, name, req.user.id],
    );

    for (const segment of segments.rows) {
      const templateSegment = await client.query(
        `INSERT INTO template_segments
           (template_id, title, type, duration_minutes, notes, order_index)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id`,
        [
          template.rows[0].id,
          segment.title,
          segment.type,
          segment.duration_minutes,
          segment.notes,
          segment.order_index,
        ],
      );

      for (const team of segment.teams) {
        await client.query(
          `INSERT INTO template_segment_teams (template_segment_id, team)
           VALUES ($1, $2)
           ON CONFLICT DO NOTHING`,
          [templateSegment.rows[0].id, team],
        );
      }
    }

    await client.query("COMMIT");
    transactionOpen = false;
    res.status(201).json({
      ...template.rows[0],
      segment_count: segments.rows.length,
    });
  } catch (err) {
    if (client && transactionOpen) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("createServiceTemplate rollback error:", rollbackError.message);
      }
    }
    console.error("createServiceTemplate error:", err.message);
    res.status(500).json({ error: err.message });
  } finally {
    client?.release();
  }
};
