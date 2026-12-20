const copyTemplateSegments = async (client, templateId, eventId) => {
  const segments = await client.query(
    `SELECT ts.id, ts.title, ts.type, ts.duration_minutes, ts.notes, ts.order_index,
       COALESCE(
         json_agg(tst.team) FILTER (WHERE tst.team IS NOT NULL),
         '[]'::json
       ) AS teams
     FROM template_segments ts
     LEFT JOIN template_segment_teams tst ON tst.template_segment_id = ts.id
     WHERE ts.template_id = $1
     GROUP BY ts.id
     ORDER BY ts.order_index ASC`,
    [templateId],
  );

  for (const templateSegment of segments.rows) {
    const segment = await client.query(
      `INSERT INTO event_segments
         (event_id, title, type, duration_minutes, notes, order_index)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        eventId,
        templateSegment.title,
        templateSegment.type,
        templateSegment.duration_minutes,
        templateSegment.notes,
        templateSegment.order_index,
      ],
    );

    for (const team of templateSegment.teams) {
      await client.query(
        `INSERT INTO segment_teams (segment_id, team)
         VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [segment.rows[0].id, team],
      );
    }
  }
};

module.exports = { copyTemplateSegments };
