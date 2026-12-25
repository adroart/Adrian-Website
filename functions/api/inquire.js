/**
 * POST /api/inquire
 *
 * Body: { name, email, vision, commissionType, budget?, timeline?, referral? }
 *
 * Sends a commission inquiry email via Resend and returns { ok: true }.
 *
 * Environment variables (set in .dev.vars locally, Cloudflare Pages dashboard in prod):
 *   RESEND_API_KEY     — re_... API key from resend.com
 *   INQUIRY_TO_EMAIL   — Inbox that receives inquiries (default: hello@adrianrasmussen.com)
 *   RESEND_FROM_EMAIL  — Verified sender address (default: noreply@adrianrasmussen.com)
 */

import { rateLimit, clientIp } from './_lib/ratelimit.js';
import { findStaticArtwork } from './_lib/artworkCatalog.js';
import { companionCardUrl, ulCardNumber } from '../../utils/universalLanguage.ts';

const ALLOWED_ORIGINS = [
  'https://adrianrasmussen.com',
  'https://www.adrianrasmussen.com',
  'https://adrian-rasmussen-art.pages.dev',
];

function isAllowedOrigin(origin, env) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  // Only allow localhost in development (when using test keys)
  if (env?.RESEND_API_KEY?.startsWith('re_test_') || !env?.RESEND_API_KEY) {
    try {
      const url = new URL(origin);
      return url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    } catch {
      return false;
    }
  }
  return false;
}

const DEFAULT_TO = 'hello@adrianrasmussen.com';
const DEFAULT_FROM = 'noreply@adrianrasmussen.com';

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildEmailHtml(data) {
  const { name, email, commissionType, vision, budget, timeline, referral,
          inquiryType, pieceId, pieceTitle, mandalaCard, purchaseSize, purchaseAddOns, purchaseAvailability, purchasePrice, location } = data;

  const isPurchase = inquiryType === 'purchase';
  const source = mandalaCard == null ? undefined : `Mandala Codes · Card ${mandalaCard}`;

  if (isPurchase) {
    const rows = [
      ['Name', name],
      ['Email', email],
      ['Piece', pieceTitle || '—'],
    ];
    if (pieceId) rows.push(['Artwork ID', pieceId]);
    if (source) rows.push(['Source', source]);
    if (purchaseSize) rows.push(['Size', purchaseSize]);
    if (purchaseAddOns && purchaseAddOns.length) rows.push(['Add-ons', purchaseAddOns.join(', ')]);
    if (purchaseAvailability) rows.push(['Availability', purchaseAvailability]);
    if (purchasePrice) rows.push(['Price', purchasePrice]);
    if (typeof location === 'string' && location.trim()) {
      rows.push(['Shipping destination', location.trim().slice(0, 180)]);
    }

    const tableRows = rows
      .map(
        ([label, value]) =>
          `<tr><td style="padding:8px 12px;font-weight:600;color:#5c4a3a;white-space:nowrap;vertical-align:top">${escapeHtml(label)}</td><td style="padding:8px 12px;color:#3d3024">${escapeHtml(value)}</td></tr>`
      )
      .join('');

    return `
<div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;color:#3d3024">
  <h2 style="font-size:22px;font-weight:400;margin-bottom:24px">New Purchase Request</h2>
  <table style="width:100%;border-collapse:collapse;margin-bottom:24px">
    ${tableRows}
  </table>
  ${vision ? `<div style="border-top:1px solid #d4c8b8;padding-top:20px">
    <h3 style="font-size:14px;text-transform:uppercase;letter-spacing:0.15em;color:#5c4a3a;margin-bottom:12px">Notes</h3>
    <p style="line-height:1.7;white-space:pre-wrap">${escapeHtml(vision)}</p>
  </div>` : ''}
</div>`.trim();
  }

  const rows = [
    ['Name', name],
    ['Email', email],
    ['Commission Type', commissionType],
  ];
  if (pieceId) rows.push(['Reference artwork', pieceTitle], ['Reference artwork ID', pieceId]);
  if (source) rows.push(['Source', source]);
  if (budget) rows.push(['Budget', budget]);
  if (timeline) rows.push(['Timeline', timeline]);
  if (referral) rows.push(['How they found you', referral]);

  const tableRows = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 12px;font-weight:600;color:#5c4a3a;white-space:nowrap;vertical-align:top">${escapeHtml(label)}</td><td style="padding:8px 12px;color:#3d3024">${escapeHtml(value)}</td></tr>`
    )
    .join('');

  return `
<div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;color:#3d3024">
  <h2 style="font-size:22px;font-weight:400;margin-bottom:24px">New Commission Inquiry</h2>
  <table style="width:100%;border-collapse:collapse;margin-bottom:24px">
    ${tableRows}
  </table>
  <div style="border-top:1px solid #d4c8b8;padding-top:20px">
    <h3 style="font-size:14px;text-transform:uppercase;letter-spacing:0.15em;color:#5c4a3a;margin-bottom:12px">What wants to exist</h3>
    <p style="line-height:1.7;white-space:pre-wrap">${escapeHtml(vision)}</p>
  </div>
</div>`.trim();
}


// Keep every inquiry in D1 as well as emailing it, so a failed email never loses
// the request. Fails soft: no DB binding, or the table not yet migrated
// (migrations/056_inquiries.sql), logs and carries on as before.
async function storeInquiry(env, row) {
  if (!env?.DB) return false;
  try {
    await env.DB.prepare(
      `INSERT INTO inquiries (id, created_at, kind, name, email, message, piece_id, piece_title,
        piece_size, piece_options, piece_price, piece_availability, details, budget, location, email_status)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, 'pending')`
    ).bind(
      row.id, row.createdAt, row.kind, row.name, row.email, row.message, row.pieceId, row.pieceTitle,
      row.pieceSize, row.pieceOptions, row.piecePrice, row.pieceAvailability, row.details, row.budget, row.location,
    ).run();
    return true;
  } catch (error) {
    console.error('Inquiry not stored:', String((error && error.message) || error));
    return false;
  }
}

async function markInquiryEmail(env, id, status, error) {
  try {
    await env.DB.prepare('UPDATE inquiries SET email_status = ?1, email_error = ?2 WHERE id = ?3')
      .bind(status, error ? String(error).slice(0, 500) : null, id).run();
  } catch (err) {
    console.error('Inquiry email status not saved:', err instanceof Error ? err.message : String(err));
  }
}

const text = (value, max = 4000) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null);

function buildInquiryRow(body, delivery, isPurchase) {
  const options = Array.isArray(body.purchaseAddOns) ? body.purchaseAddOns.filter(v => typeof v === 'string').join(', ') : null;
  return {
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    kind: isPurchase ? 'purchase' : 'commission',
    name: text(body.name, 200),
    email: text(body.email, 320),
    message: text(body.vision),
    pieceId: delivery.pieceId ?? null,
    pieceTitle: text(delivery.pieceTitle, 300),
    pieceSize: text(body.purchaseSize, 200),
    pieceOptions: options ? options.slice(0, 1000) : null,
    piecePrice: text(body.purchasePrice, 100),
    pieceAvailability: text(body.purchaseAvailability, 200),
    details: JSON.stringify({
      commissionType: text(body.commissionType, 200),
      timeline: text(body.timeline, 500),
      referral: text(body.referral, 500),
      mandalaCard: delivery.mandalaCard ?? null,
    }),
    budget: text(body.budget, 200),
    location: text(body.location, 180),
  };
}

export async function onRequestPost(context) {
  const { request, env } = context;

  const requestOrigin = request.headers.get('origin') || '';
  const origin = isAllowedOrigin(requestOrigin, env) ? requestOrigin : ALLOWED_ORIGINS[0];

  const corsHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': origin,
  };

  // Throttle inbound inquiries per IP — each one sends a paid Resend email.
  const limit = rateLimit(`inquire:${clientIp(request)}`, { max: 5, windowMs: 60_000 });
  if (!limit.allowed) {
    return new Response(JSON.stringify({ error: 'Too many requests. Please wait a moment and try again.' }), {
      status: 429,
      headers: { ...corsHeaders, 'Retry-After': String(limit.retryAfter) },
    });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: corsHeaders,
    });
  }

  // Validate required fields
  const { name, email, vision, commissionType, inquiryType } = body;
  const isPurchase = inquiryType === 'purchase';
  if (!name || !email || (!isPurchase && (!vision || !commissionType))) {
    return new Response(
      JSON.stringify({ error: 'Please fill in all required fields.' }),
      { status: 400, headers: corsHeaders }
    );
  }

  // Basic email format check
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return new Response(
      JSON.stringify({ error: 'Please provide a valid email address.' }),
      { status: 400, headers: corsHeaders }
    );
  }

  // Cross-site links can identify a public listing, not a physical edition.
  // Treat source as optional context and only include the artwork's exact card.
  const artwork = findStaticArtwork(body.pieceId);
  const pieceTitle = artwork?.title ?? (typeof body.pieceTitle === 'string' ? body.pieceTitle : '');
  const mandalaCard = artwork && body.source === 'mandalacodes' && companionCardUrl(artwork)
    && body.cardNumber === ulCardNumber(artwork.coverImage) ? body.cardNumber : undefined;
  const delivery = { ...body, pieceId: artwork?.id, pieceTitle, mandalaCard };

  const toEmail = env.INQUIRY_TO_EMAIL || DEFAULT_TO;
  const fromEmail = env.RESEND_FROM_EMAIL || DEFAULT_FROM;

  const row = buildInquiryRow(body, delivery, isPurchase);
  const stored = await storeInquiry(env, row);

  // Checked only after the request is kept, so a missing mail key loses nothing.
  if (!env.RESEND_API_KEY) {
    if (stored) {
      await markInquiryEmail(env, row.id, 'failed', 'RESEND_API_KEY is not set');
      return new Response(JSON.stringify({ ok: true, emailed: false }), { status: 200, headers: corsHeaders });
    }
    return new Response(
      JSON.stringify({ error: 'Email service is not configured. Please contact the studio directly.' }),
      { status: 503, headers: corsHeaders }
    );
  }

  let resendRes;
  try {
    resendRes = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `Adrian Rasmussen Art <${fromEmail}>`,
      to: [toEmail],
      reply_to: email,
      subject: isPurchase
        ? `Purchase Request from ${name} — ${pieceTitle || 'Piece'}`
        : `Commission Inquiry from ${name} (${commissionType})`,
      html: buildEmailHtml(delivery),
    }),
    });
  } catch (error) {
    resendRes = null;
    console.error('Resend request failed:', String((error && error.message) || error));
  }

  if (!resendRes || !resendRes.ok) {
    const err = resendRes ? await resendRes.json().catch(() => ({})) : {};
    console.error('Resend error:', JSON.stringify(err));
    if (stored) {
      // The request is safe in the database, but nobody was told. `emailed: false`
      // lets the page ask the sender to write as well.
      await markInquiryEmail(env, row.id, 'failed', JSON.stringify(err) || 'send failed');
      return new Response(JSON.stringify({ ok: true, emailed: false }), { status: 200, headers: corsHeaders });
    }
    return new Response(
      JSON.stringify({ error: 'Your message could not be sent. Please try again or contact the studio directly.' }),
      { status: 502, headers: corsHeaders }
    );
  }

  if (stored) await markInquiryEmail(env, row.id, 'sent', null);

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: corsHeaders,
  });
}

// Handle CORS preflight
export async function onRequestOptions(context) {
  const requestOrigin = context.request.headers.get('origin') || '';
  const origin = isAllowedOrigin(requestOrigin, context.env) ? requestOrigin : ALLOWED_ORIGINS[0];

  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
