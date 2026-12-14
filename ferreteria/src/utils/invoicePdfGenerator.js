import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';

// Conversor de montos numéricos a texto literal oficial (Bolivia)
export function numeroALetras(monto) {
  const unidades = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const especiales = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE'];
  const decenas = ['', 'DIEZ', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const centenas = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

  function convertirCentenas(num) {
    if (num === 0) return '';
    if (num === 100) return 'CIEN';
    const c = Math.floor(num / 100);
    const d = Math.floor((num % 100) / 10);
    const u = num % 10;
    let res = '';

    if (c > 0) res += centenas[c] + ' ';

    const resto = num % 100;
    if (resto >= 10 && resto <= 20) {
      res += especiales[resto - 10] + ' ';
    } else if (resto > 20 && resto < 30) {
      res += 'VEINTI' + unidades[u] + ' ';
    } else {
      if (d > 0) {
        res += decenas[d];
        if (u > 0) res += ' Y ' + unidades[u];
        res += ' ';
      } else if (u > 0) {
        res += unidades[u] + ' ';
      }
    }
    return res.trim();
  }

  function convertirMiles(num) {
    if (num === 0) return 'CERO';
    const millones = Math.floor(num / 1000000);
    const miles = Math.floor((num % 1000000) / 1000);
    const unidadesC = num % 1000;
    let res = '';

    if (millones > 0) {
      if (millones === 1) res += 'UN MILLÓN ';
      else res += convertirCentenas(millones) + ' MILLONES ';
    }
    if (miles > 0) {
      if (miles === 1) res += 'UN MIL ';
      else res += convertirCentenas(miles) + ' MIL ';
    }
    if (unidadesC > 0) {
      res += convertirCentenas(unidadesC);
    }
    return res.trim();
  }

  const num = Math.abs(parseFloat(monto) || 0);
  const entero = Math.floor(num);
  const decimal = Math.round((num - entero) * 100);
  const decimalStr = decimal.toString().padStart(2, '0');

  const textoEntero = convertirMiles(entero) || 'CERO';
  return `${textoEntero} ${decimalStr}/100 BOLIVIANOS`;
}

// Generador de código hash / CUF simulado consistente
function generarCodigoAutorizacion(id, fecha) {
  const seed = `CUF-${id}-${fecha}-BOL-SIAT-989530017`;
  let hash = '';
  for (let i = 0; i < seed.length; i++) {
    hash += seed.charCodeAt(i).toString(16).toUpperCase();
  }
  const fullHex = (hash + '43B4D60F29AFDED857ED2F8BFF1855BEAED0FE5E617138182BB03BF74').substring(0, 64);
  return fullHex;
}

/**
 * Genera el documento PDF de Comprobante de Venta / Nota de Venta (Control Comercial Interno)
 * @param {Object} receiptData - Datos de la venta
 * @param {Object} options - Opciones adicionales ({ openInTab: true, download: true })
 */
export async function generateInvoicePdf(receiptData, options = { openInTab: true, download: true }) {
  if (!receiptData) return null;

  const isInvoice = !!receiptData.isInvoice;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  const invoiceNum = (receiptData.numeroFactura || receiptData.id || '1').toString().replace(/^[A-Z-]+/i, '') || '1';
  const fechaStr = receiptData.time || receiptData.fechaEmision || new Date().toLocaleString('es-BO');
  const nitCliente = receiptData.nit && receiptData.nit !== '0' ? receiptData.nit : (receiptData.documento || receiptData.nitCliente || '0');
  const razonSocial = (receiptData.cliente || receiptData.client || receiptData.razonSocial || receiptData.nombreCliente || 'CLIENTE GENERAL').toUpperCase();
  const rawItems = receiptData.detalles || receiptData.items || receiptData.productos || [];
  const itemsSum = rawItems.reduce((acc, it) => {
    const q = parseFloat(it.cantidad || it.quantity || 1);
    const p = parseFloat(it.precioUnitario || it.price || it.PrecioVenta || it.precio || 0);
    const d = parseFloat(it.descuento || it.discount || 0);
    return acc + parseFloat(it.subtotal || (q * p - d) || 0);
  }, 0);
  const total = parseFloat(receiptData.total || 0);
  let subtotal = parseFloat(receiptData.subtotal || 0);
  let discount = parseFloat(receiptData.descuento || receiptData.discount || 0);
  if (itemsSum > 0 && (subtotal <= 0 || Math.abs(subtotal - total) < 0.01) && itemsSum > total + 0.01 && discount <= 0) {
    subtotal = itemsSum;
    discount = Math.max(0, itemsSum - total);
  } else if (subtotal <= 0) {
    subtotal = total;
  }
  const literalAmount = numeroALetras(total);

  // 1. ENCABEZADO SUPERIOR
  // Columna Izquierda: Datos de la Empresa
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text('FERRETERÍA CASA Y CONSTRUCCIÓN', margin, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(40, 40, 40);
  doc.text('CASA MATRIZ — OSCAR EDGAR CLAROS DAVALOS', margin, 22);
  doc.text('Nro. Punto de Venta 0', margin, 25.5);
  doc.text('ZONA: SARCO, AVENIDA: BEIJING, NRO.: 1234, TELEFONO: 72271495', margin, 29);
  doc.text('Telf: 72271495', margin, 32.5);
  doc.text('COCHABAMBA - BOLIVIA', margin, 36);

  // Columna Derecha: Datos del Comprobante
  const rightColX = pageWidth - margin;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('NIT:', rightColX - 58, 18);
  doc.setFont('helvetica', 'normal');
  doc.text('989530017', rightColX, 18, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.text(isInvoice ? 'COMPROBANTE NRO.:' : 'NOTA DE VENTA NRO.:', rightColX - 58, 22.5);
  doc.setFont('helvetica', 'normal');
  doc.text(invoiceNum, rightColX, 22.5, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.text('TIPO:', rightColX - 58, 27);
  doc.setFont('helvetica', 'normal');
  doc.text('Control Comercial Interno', rightColX, 27, { align: 'right' });

  // 2. TÍTULO CENTRAL
  const titleY = 46;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(0, 0, 0);
  doc.text(isInvoice ? 'COMPROBANTE DE VENTA' : 'NOTA DE VENTA', pageWidth / 2, titleY, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('(Documento de Control Comercial Interno - No Válido para Crédito Fiscal)', pageWidth / 2, titleY + 4, { align: 'center' });

  // 3. DATOS DEL CLIENTE Y FECHA
  const metaY = 56;
  const rightMetaX = margin + 112;
  const rightMetaValX = rightMetaX + 20;
  const razonSocialStartX = margin + 33;
  const maxRazonWidth = rightMetaX - razonSocialStartX - 4;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('Fecha:', margin, metaY);
  doc.setFont('helvetica', 'normal');
  doc.text(fechaStr, margin + 12, metaY);

  doc.setFont('helvetica', 'bold');
  doc.text('NIT/CI/CEX:', rightMetaX, metaY);
  doc.setFont('helvetica', 'normal');
  doc.text(String(nitCliente), rightMetaValX, metaY);

  doc.setFont('helvetica', 'bold');
  doc.text('Nombre/Razón Social:', margin, metaY + 4.5);
  doc.setFont('helvetica', 'normal');
  const splitRazon = doc.splitTextToSize(razonSocial, maxRazonWidth);
  doc.text(splitRazon, razonSocialStartX, metaY + 4.5);

  doc.setFont('helvetica', 'bold');
  doc.text('Cod. Cliente:', rightMetaX, metaY + 4.5);
  doc.setFont('helvetica', 'normal');
  doc.text(String(nitCliente), rightMetaValX, metaY + 4.5);

  const tableStartY = metaY + 4.5 + Math.max(1, splitRazon.length) * 3.8 + 2.5;

  // 4. TABLA DE DETALLES DE PRODUCTOS
  const tableData = rawItems.map((it, idx) => {
    const itemCode = it.codigo || it.ProductoID || it.id || (140000 + idx).toString();
    const qty = parseFloat(it.cantidad || it.quantity || 1).toFixed(2);
    const unit = (it.unidad || it.unit || 'PIEZAS').toUpperCase();
    const desc = (it.nombre || it.name || it.producto || it.descripcion || 'PRODUCTO DE FERRETERÍA').toUpperCase();
    const price = parseFloat(it.precioUnitario || it.price || it.PrecioVenta || it.precio || 0).toFixed(2);
    const itemDiscount = parseFloat(it.descuento || it.discount || 0).toFixed(2);
    const itemSubtotal = parseFloat(it.subtotal || (parseFloat(qty) * parseFloat(price) - parseFloat(itemDiscount)) || 0).toFixed(2);

    return [itemCode, qty, unit, desc, price, itemDiscount, itemSubtotal];
  });

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: margin, right: margin },
    head: [['CODIGO PRODUCTO/SERVICIO', 'CANTIDAD', 'UNIDAD MEDIDA', 'DESCRIPCION', 'PRECIO UNITARIO', 'DESCUENTO', 'SUBTOTAL']],
    body: tableData,
    theme: 'plain',
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: 6.5,
      halign: 'center',
      lineWidth: 0.2,
      lineColor: [0, 0, 0]
    },
    bodyStyles: {
      textColor: [0, 0, 0],
      fontSize: 6.5,
      lineWidth: 0.15,
      lineColor: [120, 120, 120]
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 32 },
      1: { halign: 'right', cellWidth: 16 },
      2: { halign: 'center', cellWidth: 22 },
      3: { halign: 'left' },
      4: { halign: 'right', cellWidth: 22 },
      5: { halign: 'right', cellWidth: 18 },
      6: { halign: 'right', cellWidth: 20 }
    },
    styles: {
      cellPadding: 1.5,
      overflow: 'linebreak'
    }
  });

  const finalY = doc.lastAutoTable.finalY + 3;

  // 5. RESUMEN DE TOTALES Y LITERAL
  const totalsTableX = pageWidth - margin - 65;
  // Literal a la izquierda (con ajuste de línea para no invadir la tabla de totales)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  const splitLiteralText = doc.splitTextToSize(`Son: ${literalAmount}`, totalsTableX - margin - 4);
  doc.text(splitLiteralText, margin, finalY + 4);

  // Tabla de Totales a la derecha
  const totals = [
    ['SUBTOTAL (Bs.)', subtotal.toFixed(2)],
    ['DESCUENTO (Bs.)', discount.toFixed(2)],
    ['TOTAL NETO (Bs.)', total.toFixed(2)],
    ['MONTO A PAGAR (Bs.)', total.toFixed(2)]
  ];

  autoTable(doc, {
    startY: finalY,
    margin: { left: totalsTableX },
    tableWidth: 65,
    body: totals,
    theme: 'plain',
    bodyStyles: {
      fontSize: 6.5,
      lineWidth: 0.15,
      lineColor: [120, 120, 120],
      cellPadding: 1.2
    },
    columnStyles: {
      0: { halign: 'right', fontStyle: 'bold', cellWidth: 43 },
      1: { halign: 'right', fontStyle: 'normal', cellWidth: 22 }
    }
  });

  const totalsFinalY = doc.lastAutoTable.finalY + 8;

  // 6. CÓDIGO QR DE VERIFICACIÓN INTERNA Y PIE DE PÁGINA
  const qrString = `FERRETERIA CASA Y CONSTRUCCION | COMPROBANTE NRO: ${invoiceNum} | FECHA: ${fechaStr} | TOTAL: Bs. ${total.toFixed(2)}`;
  let qrDataUrl = null;
  try {
    qrDataUrl = await QRCode.toDataURL(qrString, { width: 140, margin: 1 });
  } catch (err) {
    console.warn('No se pudo generar QR para comprobante:', err);
  }

  const footerY = Math.max(totalsFinalY, 215);

  // Textos informativos (Izquierda)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(0, 0, 0);
  const legal1 = 'FERRETERÍA CASA Y CONSTRUCCIÓN — COMPROBANTE DE CONTROL COMERCIAL INTERNO';
  doc.text(legal1, (pageWidth - 36) / 2, footerY, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  doc.setTextColor(60, 60, 60);
  doc.text('Conserve este comprobante como respaldo de su compra y garantía de entrega.', (pageWidth - 36) / 2, footerY + 4, { align: 'center' });
  doc.text('Documento de control administrativo interno sin validez fiscal tributaria. ¡Gracias por su preferencia!', (pageWidth - 36) / 2, footerY + 8, { align: 'center' });

  // Renderizar QR (Derecha)
  if (qrDataUrl) {
    doc.addImage(qrDataUrl, 'PNG', pageWidth - margin - 26, footerY - 2, 26, 26);
  }

  const fileName = `${isInvoice ? 'Comprobante_Venta' : 'Nota_Venta'}_Nro_${invoiceNum}_${new Date().toISOString().slice(0, 10)}.pdf`;

  if (options.download) {
    doc.save(fileName);
  }

  if (options.print) {
    doc.autoPrint();
    const pdfBlobUrl = doc.output('bloburl');
    try {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.src = pdfBlobUrl;
      document.body.appendChild(iframe);
      iframe.onload = () => {
        setTimeout(() => {
          try {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
          } catch (e) {
            window.open(pdfBlobUrl, '_blank');
          }
        }, 200);
      };
    } catch (e) {
      window.open(pdfBlobUrl, '_blank');
    }
  } else if (options.openInTab) {
    const pdfBlobUrl = doc.output('bloburl');
    window.open(pdfBlobUrl, '_blank');
  }

  return doc;
}

/**
 * Genera el comprobante/factura en formato Ticket Térmico 80mm para impresoras de rollo
 * @param {Object} receiptData - Datos de la venta/factura
 * @param {Object} options - { openInTab: true, download: false }
 */
export async function generateInvoiceTicketPdf(receiptData, options = { openInTab: true, download: false }) {
  if (!receiptData) return null;

  const isInvoice = receiptData.isInvoice !== undefined ? !!receiptData.isInvoice : true;
  const invoiceNum = (receiptData.numeroFactura || receiptData.id || '1').toString().replace(/^[A-Z-]+/i, '') || '1';
  const cuf = receiptData.cuf || generarCodigoAutorizacion(invoiceNum, receiptData.time || receiptData.fechaEmision || '');
  const fechaStr = receiptData.time || receiptData.fechaEmision || new Date().toLocaleString('es-BO');
  const nitCliente = receiptData.nit && receiptData.nit !== '0' ? receiptData.nit : '0';
  const razonSocial = (receiptData.cliente || receiptData.client || 'CLIENTE GENERAL').toUpperCase();
  const subtotal = parseFloat(receiptData.subtotal || receiptData.total || 0);
  const discount = parseFloat(receiptData.discount || 0);
  const total = parseFloat(receiptData.total || 0);
  const literalAmount = numeroALetras(total);

  const items = receiptData.detalles || receiptData.items || [];
  const dynamicHeight = Math.max(160, 120 + items.length * 8 + 60);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [80, dynamicHeight]
  });

  const pageWidth = 80;
  const margin = 4;
  const contentWidth = pageWidth - margin * 2;

  let y = 7;

  // 1. Cabecera Ticket
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(0, 0, 0);
  doc.text('CASA Y CONSTRUCCIÓN', pageWidth / 2, y, { align: 'center' });
  y += 3.8;

  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.text('OSCAR EDGAR CLAROS DAVALOS', pageWidth / 2, y, { align: 'center' });
  y += 3.2;
  doc.text('CASA MATRIZ - PUNTO DE VENTA 0', pageWidth / 2, y, { align: 'center' });
  y += 3.2;
  doc.text('Av. Beijing y Av. Tadeo Ahenke', pageWidth / 2, y, { align: 'center' });
  y += 3.2;
  doc.text('Telf: 72271495 • Cochabamba', pageWidth / 2, y, { align: 'center' });
  y += 3.5;

  doc.setLineDash([0.8, 0.8], 0);
  doc.setDrawColor(100, 100, 100);
  doc.line(margin, y, pageWidth - margin, y);
  y += 3.5;

  // 2. Datos del Documento / Fiscales
  const isPreOrder = !!receiptData.isPreOrder;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(`NIT: 989530017`, margin, y);
  y += 3.5;

  if (isPreOrder) {
    doc.text(`RESERVA DE PEDIDO: #${receiptData.id || invoiceNum}`, margin, y);
    y += 3.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(180, 83, 9); // Amber/orange
    doc.text('ESTADO: PENDIENTE (RECOJO EN TIENDA)', margin, y);
    doc.setTextColor(0, 0, 0);
    y += 3.5;
  } else {
    doc.text(isInvoice ? `COMPROBANTE NRO: ${invoiceNum}` : `NOTA DE ENTREGA NRO: ${invoiceNum}`, margin, y);
    y += 3.5;
  }

  doc.line(margin, y, pageWidth - margin, y);
  y += 3.5;

  // 3. Datos del Cliente
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text('FECHA:', margin, y);
  doc.setFont('helvetica', 'normal');
  doc.text(fechaStr, margin + 12, y);
  y += 3.2;

  doc.setFont('helvetica', 'bold');
  doc.text('SEÑOR(ES):', margin, y);
  doc.setFont('helvetica', 'normal');
  const splitClient = doc.splitTextToSize(razonSocial, contentWidth - 18);
  doc.text(splitClient, margin + 18, y);
  y += splitClient.length * 3.1 + 0.8;

  doc.setFont('helvetica', 'bold');
  doc.text('NIT / CI:', margin, y);
  doc.setFont('helvetica', 'normal');
  doc.text(nitCliente, margin + 14, y);
  y += 3.8;

  doc.line(margin, y, pageWidth - margin, y);
  y += 1.5;

  // 4. Tabla de Productos (Formato Ticket)
  const ticketTableData = items.map(it => {
    const qty = parseFloat(it.cantidad || it.quantity || 1).toFixed(2);
    const name = (it.nombre || it.producto || it.name || 'PRODUCTO').toUpperCase();
    const price = parseFloat(it.precioUnitario || it.price || 0).toFixed(2);
    const sub = parseFloat(it.subtotal || 0).toFixed(2);
    return [qty, name, price, sub];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['CANT', 'DETALLE', 'P.U.', 'TOTAL']],
    body: ticketTableData,
    theme: 'plain',
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: 6.5,
      halign: 'left',
      cellPadding: 0.8
    },
    bodyStyles: {
      textColor: [0, 0, 0],
      fontSize: 6,
      cellPadding: 0.8
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'left', cellWidth: 34 },
      2: { halign: 'right', cellWidth: 13 },
      3: { halign: 'right', cellWidth: 15 }
    },
    styles: { overflow: 'linebreak' }
  });

  y = doc.lastAutoTable.finalY + 2;

  doc.line(margin, y, pageWidth - margin, y);
  y += 3.5;

  // 5. Totales Ticket
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.text('SUBTOTAL: Bs.', margin + 28, y);
  doc.text(subtotal.toFixed(2), pageWidth - margin, y, { align: 'right' });
  y += 3.2;

  if (discount > 0) {
    doc.text('DESCUENTO: -Bs.', margin + 28, y);
    doc.text(discount.toFixed(2), pageWidth - margin, y, { align: 'right' });
    y += 3.2;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('TOTAL A PAGAR: Bs.', margin + 20, y);
  doc.text(total.toFixed(2), pageWidth - margin, y, { align: 'right' });
  y += 3.5;

  doc.line(margin, y, pageWidth - margin, y);
  y += 3.2;

  // Literal
  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  const splitLiteral = doc.splitTextToSize(`SON: ${literalAmount}`, contentWidth);
  doc.text(splitLiteral, margin, y);
  y += splitLiteral.length * 2.6 + 2;

  // 6. QR Code / Leyenda
  if (isPreOrder) {
    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(180, 83, 9);
    const legPre = 'COMPROBANTE DE RESERVA - NO VÁLIDO PARA CRÉDITO FISCAL';
    doc.text(legPre, pageWidth / 2, y, { align: 'center' });
    y += 3.5;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(50, 50, 50);
    const legPreDesc = 'Presente este comprobante y su respaldo de pago en nuestro mostrador central (Av. Beijing y Av. Tadeo Haenke) para validar el pedido y recibir su Comprobante de Venta.';
    const splitPre = doc.splitTextToSize(legPreDesc, contentWidth);
    doc.text(splitPre, pageWidth / 2, y, { align: 'center' });
    y += splitPre.length * 2.2 + 2;

    doc.setFontSize(6);
    doc.setFont('helvetica', 'bold');
    doc.text('¡Gracias por su preferencia!', pageWidth / 2, y, { align: 'center' });
  } else {
    const qrString = `FERRETERIA CASA Y CONSTRUCCION | ${isInvoice ? 'COMPROBANTE' : 'NOTA DE ENTREGA'} NRO: ${invoiceNum} | TOTAL: Bs. ${total.toFixed(2)}`;
    try {
      const qrDataUrl = await QRCode.toDataURL(qrString, { width: 90, margin: 0 });
      doc.addImage(qrDataUrl, 'PNG', (pageWidth - 22) / 2, y, 22, 22);
      y += 24;
    } catch (err) {
      console.warn('QR error:', err);
    }

    // Leyenda comercial interna
    doc.setFontSize(5);
    doc.setTextColor(50, 50, 50);
    const leg1 = isInvoice
      ? 'COMPROBANTE DE CONTROL COMERCIAL INTERNO — NO VÁLIDO PARA CRÉDITO FISCAL'
      : 'NOTA DE ENTREGA — CONTROL COMERCIAL INTERNO';
    const splitLeg = doc.splitTextToSize(leg1, contentWidth);
    doc.text(splitLeg, pageWidth / 2, y, { align: 'center' });
    y += splitLeg.length * 2.2 + 1;

    doc.text('Conserve este comprobante como respaldo de su compra.', pageWidth / 2, y, { align: 'center' });
    y += 3;
    doc.text('¡Gracias por su compra!', pageWidth / 2, y, { align: 'center' });
  }

  const fileName = isPreOrder
    ? `Reserva_Pedido_${receiptData.id || invoiceNum}.pdf`
    : `${isInvoice ? 'Comprobante_Venta' : 'Nota_Entrega'}_80mm_Nro_${invoiceNum}.pdf`;

  if (options.download) {
    doc.save(fileName);
  }

  if (options.print) {
    doc.autoPrint();
    const pdfBlobUrl = doc.output('bloburl');
    try {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.src = pdfBlobUrl;
      document.body.appendChild(iframe);
      iframe.onload = () => {
        setTimeout(() => {
          try {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
          } catch (e) {
            window.open(pdfBlobUrl, '_blank');
          }
        }, 200);
      };
    } catch (e) {
      window.open(pdfBlobUrl, '_blank');
    }
  } else if (options.openInTab) {
    const pdfBlobUrl = doc.output('bloburl');
    window.open(pdfBlobUrl, '_blank');
  }

  return doc;
}

/**
 * Genera el Acta / Resumen de Arqueo y Cierre de Caja Diaria en formato PDF
 */
export function generateCashClosePdf(data) {
  if (!data) return null;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(0, 0, 0);
  doc.text('FERRETERÍA CASA Y CONSTRUCCIÓN', pageWidth / 2, 20, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(70, 70, 70);
  doc.text('AV. BEIJING Y AV. TADEO HAENKE • COCHABAMBA, BOLIVIA', pageWidth / 2, 25, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  doc.text('ACTA DE ARQUEO Y CIERRE DE CAJA DIARIA', pageWidth / 2, 34, { align: 'center' });

  const regId = data.CajaID || data.id || 'N/A';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Registro de Turno: #${regId}`, margin, 45);
  doc.text(`Responsable: ${data.empleadoNombre || 'Operador POS'}`, margin, 51);
  doc.text(`Fecha Apertura: ${data.fechaApertura || '-'}`, margin, 57);
  doc.text(`Fecha Cierre: ${data.fechaCierre || '-'}`, pageWidth - margin, 57, { align: 'right' });

  const inicial = parseFloat(data.montoInicial || 0);
  const aumentos = parseFloat(data.totalAumentos || 0);
  const ventasEf = parseFloat(data.totalVentasEfectivo || 0);
  const ventasDig = parseFloat(data.totalVentasDigital || 0);
  const esperado = parseFloat(data.totalEsperado || (inicial + aumentos + ventasEf));
  const finalReal = parseFloat(data.montoFinal || 0);
  const diff = parseFloat(data.diferencia !== undefined ? data.diferencia : (finalReal - esperado));

  autoTable(doc, {
    startY: 64,
    margin: { left: margin, right: margin },
    head: [['CONCEPTO DE ARQUEO DE CAJA', 'IMPORTE (Bs.)']],
    body: [
      ['Efectivo Inicial en Caja (Apertura)', inicial.toFixed(2)],
      ['Dotaciones / Aumentos de Cambio', aumentos.toFixed(2)],
      ['Ingresos por Ventas en Efectivo', ventasEf.toFixed(2)],
      ['Ingresos por Ventas Digitales (QR)', ventasDig.toFixed(2)],
      ['Total Efectivo Esperado en Gaveta', esperado.toFixed(2)],
      ['Efectivo Real Declarado al Cierre', finalReal.toFixed(2)],
      [`Diferencia / Cuadre (${diff === 0 ? 'Cuadrado' : diff > 0 ? 'Sobrante' : 'Faltante'})`, diff.toFixed(2)]
    ],
    theme: 'grid',
    headStyles: { fillColor: [24, 24, 27], textColor: [255, 255, 255], fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5, textColor: [20, 20, 20] },
    columnStyles: { 0: { halign: 'left' }, 1: { halign: 'right', cellWidth: 42, fontStyle: 'bold' } }
  });

  const endY = doc.lastAutoTable.finalY + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('Observaciones de cierre:', margin, endY);
  doc.setFont('helvetica', 'normal');
  const splitObs = doc.splitTextToSize(data.observaciones || 'Cierre de turno normal sin novedades.', pageWidth - margin * 2);
  doc.text(splitObs, margin, endY + 5);

  const signY = endY + 5 + Math.max(1, splitObs.length) * 4.5 + 24;
  doc.setDrawColor(120, 120, 120);
  doc.line(margin, signY, margin + 65, signY);
  doc.line(pageWidth - margin - 65, signY, pageWidth - margin, signY);
  doc.setFontSize(8);
  doc.text('Firma Cajero / Operador', margin + 32.5, signY + 5, { align: 'center' });
  doc.text('V°B° Administración', pageWidth - margin - 32.5, signY + 5, { align: 'center' });

  doc.save(`Arqueo_Caja_${regId}_${new Date().toISOString().slice(0, 10)}.pdf`);
  return doc;
}
