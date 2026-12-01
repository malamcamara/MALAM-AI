import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import PptxGenJS from 'pptxgenjs';

function sanitizeFileName(name) {
  return (
    (name || 'malam-documento')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'malam-documento'
  );
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadDocxFile(docData) {
  const children = [
    new Paragraph({
      text: docData.title || 'Documento MALAM AI',
      heading: HeadingLevel.TITLE,
      spacing: { after: 160 },
    }),
  ];

  if (docData.subtitle) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: docData.subtitle,
            italics: true,
            size: 24,
          }),
        ],
        spacing: { after: 280 },
      })
    );
  }

  for (const sec of docData.sections || []) {
    if (sec.heading) {
      children.push(
        new Paragraph({
          text: sec.heading,
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 220, after: 120 },
        })
      );
    }

    for (const p of sec.paragraphs || []) {
      children.push(
        new Paragraph({
          text: p,
          spacing: { after: 140 },
        })
      );
    }

    for (const b of sec.bullets || []) {
      children.push(
        new Paragraph({
          text: b,
          bullet: { level: 0 },
          spacing: { after: 80 },
        })
      );
    }
  }

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${sanitizeFileName(docData.title)}.docx`);
}

export async function downloadPptxFile(pptxData) {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'MALAM AI';
  pptx.title = pptxData.title || 'Apresentação MALAM AI';

  const cover = pptx.addSlide();
  cover.background = { color: '090B14' };
  cover.addText(pptxData.title || 'Apresentação MALAM AI', {
    x: 0.8,
    y: 1.8,
    w: 11.6,
    h: 1.2,
    fontSize: 36,
    bold: true,
    color: 'FFFFFF',
  });

  if (pptxData.subtitle) {
    cover.addText(pptxData.subtitle, {
      x: 0.8,
      y: 3.1,
      w: 11.6,
      h: 0.9,
      fontSize: 18,
      color: '67E8F9',
    });
  }

  for (const s of pptxData.slides || []) {
    const slide = pptx.addSlide();
    slide.background = { color: '0B0E1A' };

    slide.addText(s.title || 'Slide', {
      x: 0.7,
      y: 0.5,
      w: 12,
      h: 0.8,
      fontSize: 24,
      bold: true,
      color: 'E9D5FF',
    });

    const bulletItems = (s.bullets || []).map((item) => ({
      text: item,
      options: { bullet: { indent: 18 }, breakLine: true },
    }));

    if (bulletItems.length > 0) {
      slide.addText(bulletItems, {
        x: 0.8,
        y: 1.5,
        w: 11.6,
        h: 4.3,
        fontSize: 16,
        color: 'F1F5F9',
        valign: 'top',
      });
    }

    if (s.speakerNotes) {
      slide.addNotes(s.speakerNotes);
    }
  }

  await pptx.writeFile({ fileName: `${sanitizeFileName(pptxData.title)}.pptx` });
}