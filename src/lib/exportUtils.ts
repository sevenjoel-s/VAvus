import { jsPDF } from 'jspdf';
import { getAuthHeaders } from './firebase';

export function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.txt') ? filename : `${filename}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function downloadDocxFile(filename: string, title: string, content: string) {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/export/docx', {
    method: 'POST',
    headers,
    body: JSON.stringify({ title, content }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'DOCX export failed' }));
    throw new Error(err.error || 'DOCX export failed');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.docx') ? filename : `${filename}.docx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function hasNonLatinScript(text: string): boolean {
  return /[^\u0000-\u024F\s\p{P}]/u.test(text);
}

export function downloadPdfFile(filename: string, title: string, content: string) {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 48;

  if (!hasNonLatinScript(`${title} ${content}`)) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.setTextColor(23, 70, 162);
    pdf.text(title, margin, 56);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    pdf.setTextColor(30, 41, 59);
    const lines = pdf.splitTextToSize(content, pageWidth - margin * 2) as string[];
    let y = 84;
    for (const line of lines) {
      if (y > pageHeight - 48) {
        pdf.addPage();
        y = 56;
      }
      pdf.text(line, margin, y);
      y += 16;
    }
    pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
    return;
  }

  // Render Unicode scripts (Ge'ez, Arabic, CJK, Devanagari) cleanly onto a high-DPI canvas page
  const canvas = document.createElement('canvas');
  canvas.width = 1190;
  canvas.height = 1684;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    downloadTextFile(filename.replace(/\.pdf$/i, '.txt'), `${title}\n\n${content}`);
    return;
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#1746A2';
  ctx.font = 'bold 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(title, 80, 100);
  ctx.fillStyle = '#1E293B';
  ctx.font = '24px "DM Sans", system-ui, sans-serif';

  const maxWidth = canvas.width - 160;
  const paragraphs = content.split(/\r?\n/);
  let y = 160;
  for (const para of paragraphs) {
    const words = para.split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth) {
        ctx.fillText(line, 80, y);
        y += 36;
        line = word;
        if (y > canvas.height - 100) {
          pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, pageWidth, pageHeight);
          pdf.addPage();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = '#1E293B';
          ctx.font = '24px "DM Sans", system-ui, sans-serif';
          y = 90;
        }
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, 80, y);
      y += 36;
    }
    y += 10;
  }
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, pageWidth, pageHeight);
  pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export async function shareContent(params: { title: string; text: string }): Promise<'shared' | 'copied'> {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title: params.title, text: params.text });
      return 'shared';
    } catch {
      // Fallback to clipboard copy if user dismissed share sheet
    }
  }
  await navigator.clipboard.writeText(params.text);
  return 'copied';
}
