import { jsPDF } from 'jspdf';
import type { WeeklyAnalysis } from '@/lib/weeklyAnalysis';

const PAGE_WIDTH = 210; // A4 mm
const PAGE_HEIGHT = 297;
const MARGIN = 18;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

interface Cursor {
  doc: jsPDF;
  y: number;
}

function ensureRoom(c: Cursor, needed: number) {
  if (c.y + needed > PAGE_HEIGHT - MARGIN) {
    c.doc.addPage();
    c.y = MARGIN;
  }
}

function heading(c: Cursor, text: string, size = 14) {
  ensureRoom(c, 10);
  c.doc.setFont('helvetica', 'bold');
  c.doc.setFontSize(size);
  c.doc.setTextColor(20, 20, 20);
  c.doc.text(text, MARGIN, c.y);
  c.y += size * 0.5 + 2;
}

function label(c: Cursor, text: string) {
  ensureRoom(c, 6);
  c.doc.setFont('helvetica', 'bold');
  c.doc.setFontSize(10);
  c.doc.setTextColor(150, 110, 30);
  c.doc.text(text.toUpperCase(), MARGIN, c.y);
  c.y += 5;
}

function paragraph(c: Cursor, text: string, size = 10, color: [number, number, number] = [40, 40, 40]) {
  c.doc.setFont('helvetica', 'normal');
  c.doc.setFontSize(size);
  c.doc.setTextColor(color[0], color[1], color[2]);
  const lines = c.doc.splitTextToSize(text, CONTENT_WIDTH) as string[];
  for (const line of lines) {
    ensureRoom(c, 6);
    c.doc.text(line, MARGIN, c.y);
    c.y += 5;
  }
  c.y += 1;
}

function bullet(c: Cursor, text: string) {
  c.doc.setFont('helvetica', 'normal');
  c.doc.setFontSize(10);
  c.doc.setTextColor(40, 40, 40);
  const lines = c.doc.splitTextToSize(text, CONTENT_WIDTH - 6) as string[];
  lines.forEach((line, i) => {
    ensureRoom(c, 6);
    c.doc.text(i === 0 ? `•  ${line}` : `   ${line}`, MARGIN, c.y);
    c.y += 5;
  });
}

function divider(c: Cursor) {
  ensureRoom(c, 6);
  c.doc.setDrawColor(210, 210, 210);
  c.doc.line(MARGIN, c.y, PAGE_WIDTH - MARGIN, c.y);
  c.y += 6;
}

function highlightedLink(c: Cursor, url: string) {
  const label = `Chart: ${url}`;
  const wrapped = c.doc.splitTextToSize(label, CONTENT_WIDTH - 8) as string[];
  const boxHeight = wrapped.length * 5 + 6;

  ensureRoom(c, boxHeight + 6);

  const boxY = c.y;
  c.doc.setFillColor(232, 242, 255);
  c.doc.setDrawColor(142, 180, 235);
  c.doc.roundedRect(MARGIN, boxY, CONTENT_WIDTH, boxHeight, 2, 2, 'FD');

  c.doc.setFont('helvetica', 'normal');
  c.doc.setFontSize(9);
  c.doc.setTextColor(0, 102, 204);
  c.doc.text(wrapped, MARGIN + 4, boxY + 5, { baseline: 'top' });

  c.y = boxY + boxHeight + 7;
}

function money(v: number) {
  return `${v < 0 ? '-' : ''}$${Math.abs(v).toFixed(2)}`;
}
function pct(v: number) {
  return `${(v * 100).toFixed(0)}%`;
}

/** Generates and triggers a browser download of a PDF summarizing one week's analysis. */
export function exportWeeklyReviewPdf(analysis: WeeklyAnalysis, accountLabel = 'Killzone Trading Journal') {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const c: Cursor = { doc, y: MARGIN };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(20, 20, 20);
  doc.text('Weekly Trading Review', MARGIN, c.y);
  c.y += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(100, 100, 100);
  doc.text(`${accountLabel}  •  ${analysis.weekStart} to ${analysis.weekEnd}`, MARGIN, c.y);
  c.y += 10;
  divider(c);

  if (analysis.trades === 0) {
    paragraph(c, 'No trades were logged for this week.');
  } else {
    heading(c, 'Headline');
    paragraph(
      c,
      `${analysis.trades} trades  •  ${analysis.wins}W / ${analysis.losses}L / ${analysis.be}BE  •  Win rate ${pct(analysis.winRate)}  •  ` +
        `Net PnL ${money(analysis.netPnl)}  •  Avg R:R ${analysis.avgRR.toFixed(2)}`
    );
    c.y += 2;

    heading(c, 'Trend vs Trailing Average');
    paragraph(c, `Win rate: ${pct(analysis.trend.winRate.thisWeek)} (trailing avg ${pct(analysis.trend.winRate.baseline)})`);
    paragraph(c, `Net PnL: ${money(analysis.trend.netPnl.thisWeek)} (trailing avg ${money(analysis.trend.netPnl.baseline)})`);
    paragraph(c, `Avg R:R: ${analysis.trend.avgRR.thisWeek.toFixed(2)} (trailing avg ${analysis.trend.avgRR.baseline.toFixed(2)})`);
    paragraph(c, `Avg Leverage: ${analysis.trend.avgLeverage.thisWeek.toFixed(0)}x (trailing avg ${analysis.trend.avgLeverage.baseline.toFixed(0)}x)`);
    c.y += 2;

    heading(c, 'Key Observations');
    if (analysis.observations.length === 0) paragraph(c, 'No notable deviations from your baseline this week.');
    for (const obs of analysis.observations) bullet(c, obs);
    c.y += 2;

    heading(c, 'Checklist Discipline');
    paragraph(
      c,
      `${analysis.discipline.validGateTrades} fully confirmed trades — ${pct(analysis.discipline.validGateWinRate)} win rate. ` +
        `${analysis.discipline.totalTrades - analysis.discipline.validGateTrades} trades without full confirmation — ${pct(analysis.discipline.otherWinRate)} win rate.`
    );
    c.y += 2;

    heading(c, 'Streaks & Drawdown');
    paragraph(
      c,
      `Max win streak: ${analysis.streaks.maxWinStreak}  •  Max loss streak: ${analysis.streaks.maxLossStreak}  •  ` +
        `Max drawdown this week: ${money(-analysis.maxDrawdownThisWeek)}`
    );
    c.y += 2;

    if (analysis.bySession.length) {
      heading(c, 'By Session');
      for (const s of analysis.bySession) {
        paragraph(c, `${s.label}: ${s.trades} trades, ${pct(s.winRate)} win rate, ${money(s.netPnl)}`);
      }
      c.y += 2;
    }

    if (analysis.bySetup.length) {
      heading(c, 'By Setup');
      for (const s of analysis.bySetup) {
        paragraph(c, `${s.label}: ${s.trades} trades, ${pct(s.winRate)} win rate, ${money(s.netPnl)}`);
      }
      c.y += 2;
    }

    if (analysis.sessionNotesThisWeek.length) {
  heading(c, 'Session Journal');
  for (const n of analysis.sessionNotesThisWeek) {
    label(c, `${n.note_date} — ${n.session} (${n.direction})`);
    paragraph(c, n.note);
    if (n.tv_link) {
      c.y -= 1;
      highlightedLink(c, n.tv_link);
    }
  }
}
  }

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(160, 160, 160);
    doc.text(`Page ${i} of ${pageCount}`, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 10, { align: 'right' });
  }

  doc.save(`weekly-review-${analysis.weekStart}.pdf`);
}