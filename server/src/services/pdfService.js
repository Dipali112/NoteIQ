import pdfParse from 'pdf-parse';

export const extractTextFromFile = async (file) => {
  if (!file || !file.buffer) {
    throw new Error('No file buffer provided for text extraction.');
  }

  const { originalname, buffer, mimetype } = file;
  const isPdf = mimetype === 'application/pdf' || originalname.toLowerCase().endsWith('.pdf');

  let extractedText = '';

  try {
    if (isPdf) {
      const parsed = await pdfParse(buffer);
      extractedText = parsed.text || '';
    } else {
      // Text file
      extractedText = buffer.toString('utf-8');
    }

    // Clean whitespace and normalize
    extractedText = extractedText.replace(/\r\n/g, '\n').trim();

    if (!extractedText || extractedText.length < 10) {
      throw new Error('The uploaded file contains little to no readable text. Please provide a valid PDF or TXT file with study material.');
    }

    return extractedText;
  } catch (err) {
    if (err.message.includes('little to no readable text')) {
      throw err;
    }
    throw new Error(`Failed to process and extract text from ${originalname}: ${err.message}`);
  }
};
