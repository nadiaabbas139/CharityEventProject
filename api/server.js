
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
dotenv.config();
import {pool} from './event_db.js';

const app =express();
app.use(cors());
app.use(express.json());

function mapEventRow(row) {
  return {
    id: row.id,
    name: row.name,
    shortDescription: row.short_description,
    fullDescription: row.full_description,
    eventDateTime: row.event_datetime, 
    location: row.location,
    category: row.category_name,
    categoryId: row.category_id,
    charity: row.charity_name,
    charityId: row.charity_id,
    ticketPrice: Number(row.ticket_price),
    goalAmount: Number(row.goal_amount),
    progressAmount: Number(row.progress_amount),
    imageUrl: row.image_url,
    isSuspended: Boolean(row.is_suspended)
  };
}

app.get('/api/events', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT e.*, c.name AS category_name, ch.name AS charity_name
       FROM events e
       LEFT JOIN categories c ON e.category_id = c.id
       LEFT JOIN charities ch ON e.charity_id = ch.id
       WHERE e.is_suspended = 0
       ORDER BY e.event_datetime ASC`
    );

    res.json({ success: true, data: rows.map(mapEventRow) });

  } catch (err) {
    console.error('GET /api/events error', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});


app.get('/api/categories', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, name FROM categories ORDER BY name');
    res.json({ success: true, data:rows });
  } catch (err) {
    console.error('GET /api/categories error', err);
    res.status(500).json({ success: false, message:'server error' });
  }
});

app.get('/api/events/search', async (req, res) => {
  try {
    const { date, location, category } =req.query;
    const whereClauses=['e.is_suspended = 0'];
    const params=[];

    if (date) {
      whereClauses.push('DATE(e.event_datetime) = ?');
      params.push(date);
    }

    if (location) {
      whereClauses.push('e.location LIKE ?');
      params.push(`%${location}%`);
    }

    if (category) {
      if (/^\d+$/.test(category)) {
        whereClauses.push('e.category_id = ?');
        params.push(Number(category));
      } else {
        whereClauses.push('c.name LIKE ?');
        params.push(`%${category}%`);
      }
    }

    whereClauses.push('e.event_datetime >= NOW()');

    const sql = `
      SELECT e.*, c.name as category_name, ch.name as charity_name
      FROM events e
      LEFT JOIN categories c ON e.category_id = c.id
      LEFT JOIN charities ch ON e.charity_id = ch.id
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY e.event_datetime ASC
    `;

    const [rows]=await pool.query(sql, params);
    res.json({ success: true, data: rows.map(mapEventRow) });
  } catch (err) {
    console.error('GET /api/events/search error', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

app.get('/api/events/:id', async (req, res) => {
  try {
    const id=Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid id' });

    const [rows]=await pool.query(
      `SELECT e.*, c.name AS category_name, ch.name AS charity_name, 
              ch.contact_email AS charity_email, ch.website AS charity_website
       FROM events e
       LEFT JOIN categories c ON e.category_id = c.id
       LEFT JOIN charities ch ON e.charity_id = ch.id
       WHERE e.id = ? AND e.is_suspended = 0
       LIMIT 1`, [id]
    );

    if (rows.length ===0) {
      return res.status(404).json({ success: false, message: 'Event not found or suspended' });
    }

    res.json({ success: true, data:mapEventRow(rows[0]) });
  } catch (err) {
    console.error('GET /api/events/:id error', err);
    res.status(500).json({ success: false, message: 'server error' });
  }
});

app.get('/', (req, res) => res.send('Charity Events API is running.'));

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`API server is running on port ${port}`);
});
