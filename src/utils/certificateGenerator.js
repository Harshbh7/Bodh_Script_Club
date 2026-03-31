import { jsPDF } from 'jspdf';

/**
 * Generates a professional certificate for a participant.
 * @param {Object} data - { studentName, eventTitle, date, regNo }
 */
export const generateCertificate = (data) => {
  const { studentName, eventTitle, date, regNo } = data;
  
  // Create PDF (Landscape A4)
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();

  // 1. Draw Border
  doc.setDrawColor(6, 182, 212); // Neon Blue
  doc.setLineWidth(2);
  doc.rect(5, 5, width - 10, height - 10);
  
  doc.setDrawColor(79, 70, 229); // Indigo
  doc.setLineWidth(0.5);
  doc.rect(7, 7, width - 14, height - 14);

  // 2. Add Background Elements (Subtle)
  doc.setFillColor(249, 250, 251);
  doc.rect(10, 10, width - 20, height - 20, 'F');

  // 3. Header
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(40);
  doc.text('CERTIFICATE', width / 2, 45, { align: 'center' });
  
  doc.setFontSize(14);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(107, 114, 128);
  doc.text('OF APPRECIATION', width / 2, 55, { align: 'center' });

  // 4. Logo / Club Name
  doc.setTextColor(79, 70, 229);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('BODH SCRIPT CLUB', width / 2, 25, { align: 'center' });

  // 5. Main Body
  doc.setTextColor(17, 24, 39);
  doc.setFontSize(16);
  doc.text('This is to certify that', width / 2, 80, { align: 'center' });

  doc.setTextColor(6, 182, 212);
  doc.setFontSize(32);
  doc.setFont('helvetica', 'bold');
  doc.text(studentName.toUpperCase(), width / 2, 100, { align: 'center' });

  doc.setTextColor(17, 24, 39);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'normal');
  doc.text(`Registration No: ${regNo || 'N/A'}`, width / 2, 110, { align: 'center' });

  doc.text('has successfully participated and completed the', width / 2, 125, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(eventTitle, width / 2, 140, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(14);
  doc.text(`Held on ${new Date(date).toLocaleDateString()} at Bodh Script Club`, width / 2, 155, { align: 'center' });

  // 6. Signatures (Placeholders)
  doc.setDrawColor(209, 213, 219);
  doc.line(50, 180, 100, 180);
  doc.line(width - 100, 180, width - 50, 180);

  doc.setFontSize(10);
  doc.text('Faculty Incharge', 75, 185, { align: 'center' });
  doc.text('Club President', width - 75, 185, { align: 'center' });

  // 7. Footer
  doc.setFontSize(8);
  doc.setTextColor(156, 163, 175);
  doc.text('Verify at: https://bodhscriptclub.vercel.app/verify', width / 2, height - 15, { align: 'center' });

  // Save the PDF
  doc.save(`${studentName.replace(/\s+/g, '_')}_Certificate.pdf`);
};
