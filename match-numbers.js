const fs = require('fs');
const path = require('path');

/**
 * Calculate Levenshtein distance between two strings
 * Used for fuzzy matching when descriptions don't match exactly
 */
function levenshteinDistance(str1, str2) {
    const len1 = str1.length;
    const len2 = str2.length;
    const matrix = [];

    for (let i = 0; i <= len1; i++) {
        matrix[i] = [i];
    }

    for (let j = 0; j <= len2; j++) {
        matrix[0][j] = j;
    }

    for (let i = 1; i <= len1; i++) {
        for (let j = 1; j <= len2; j++) {
            if (str1.charAt(i - 1) === str2.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j - 1] + 1, // substitution
                    matrix[i][j - 1] + 1,     // insertion
                    matrix[i - 1][j] + 1      // deletion
                );
            }
        }
    }

    return matrix[len1][len2];
}

/**
 * Calculate similarity ratio between two strings (0 to 1)
 * Higher is better match
 */
function similarityRatio(str1, str2) {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;

    if (longer.length === 0) {
        return 1.0;
    }

    const distance = levenshteinDistance(longer, shorter);
    return (longer.length - distance) / longer.length;
}

/**
 * Normalize string for better matching
 */
function normalizeString(str) {
    return str.toLowerCase()
        .replace(/[^\w\s]/g, ' ')  // Replace special chars with space
        .replace(/\s+/g, ' ')       // Collapse multiple spaces
        .trim();
}

/**
 * Find best match for a description in the numbers data
 */
function findBestMatch(description, numbersData, threshold = 0.6) {
    let bestMatch = null;
    let bestScore = 0;

    const normalizedDesc = normalizeString(description);

    for (const item of numbersData) {
        const normalizedItemDesc = normalizeString(item.description);

        // Try full match
        let score = similarityRatio(normalizedDesc, normalizedItemDesc);

        // Also try partial matching (in case description is cut off)
        const partialScore1 = similarityRatio(
            normalizedDesc.substring(0, Math.min(normalizedDesc.length, normalizedItemDesc.length)),
            normalizedItemDesc.substring(0, Math.min(normalizedDesc.length, normalizedItemDesc.length))
        );

        score = Math.max(score, partialScore1);

        // Check if either string contains the other
        if (normalizedDesc.includes(normalizedItemDesc) || normalizedItemDesc.includes(normalizedDesc)) {
            score = Math.max(score, 0.8);
        }

        if (score > bestScore) {
            bestScore = score;
            bestMatch = item;
        }
    }

    if (bestScore >= threshold) {
        return { match: bestMatch, score: bestScore };
    }

    return null;
}

/**
 * Parse the numbers file (pipe-delimited)
 */
function parseNumbersFile(filePath) {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n').filter(line => line.trim());

    if (lines.length === 0) {
        throw new Error('Numbers file is empty');
    }

    // Skip header
    const dataLines = lines.slice(1);
    const numbersData = [];

    for (const line of dataLines) {
        const parts = line.split('|');
        if (parts.length >= 2) {
            numbersData.push({
                number: parts[0].trim(),
                description: parts[1].trim(),
                fullLine: line
            });
        }
    }

    return numbersData;
}

/**
 * Check if a line is a section header (e.g., "AMA --- AUTOMOTIVE & MOTORCYCLE ACC.")
 */
function isSectionHeader(line) {
    // Section headers typically have "---" or are all caps abbreviations
    return line.includes('---') || /^[A-Z]{2,5}\s*---/.test(line);
}

/**
 * Process an info file and add number column
 */
function processInfoFile(infoFilePath, numbersData, outputPath) {
    const content = fs.readFileSync(infoFilePath, 'utf-8');
    const lines = content.split('\n');

    if (lines.length === 0) {
        console.log(`Warning: ${infoFilePath} is empty`);
        return;
    }

    const outputLines = [];
    let headerProcessed = false;
    let matchCount = 0;
    let noMatchCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < lines.length; i++) {
        const rawLine = lines[i];
        const line = rawLine.trim();

        // Preserve empty lines
        if (!line) {
            outputLines.push(rawLine);
            continue;
        }

        // Handle header line (first non-empty line)
        if (!headerProcessed) {
            // Check if this is actually the header by looking for "Description" or similar
            if (line.toLowerCase().includes('description') || line.includes('|')) {
                outputLines.push('Number|' + line);
                headerProcessed = true;
                continue;
            }
        }

        // Skip section headers
        if (isSectionHeader(line)) {
            outputLines.push('|' + line); // Add empty number column for section headers
            skippedCount++;
            console.log(`- Section header: "${line}"`);
            continue;
        }

        // Try to extract description from the line
        // Assuming the line might be pipe-delimited or just text
        const parts = line.split('|');
        const description = parts[0].trim(); // Use first part as description

        // Skip if description is empty or too short
        if (!description || description.length < 3) {
            outputLines.push('|' + line);
            continue;
        }

        // Find matching number
        const result = findBestMatch(description, numbersData);

        if (result) {
            outputLines.push(`${result.match.number}|${line}`);
            matchCount++;
            console.log(`✓ Matched: "${description.substring(0, 60)}${description.length > 60 ? '...' : ''}" -> #${result.match.number} [Score: ${result.score.toFixed(2)}]`);
        } else {
            outputLines.push(`?|${line}`);
            noMatchCount++;
            console.log(`✗ No match: "${description.substring(0, 60)}${description.length > 60 ? '...' : ''}"`);
        }
    }

    // Write output
    fs.writeFileSync(outputPath, outputLines.join('\n'), 'utf-8');

    console.log(`\n--- Summary for ${path.basename(infoFilePath)} ---`);
    console.log(`Matched: ${matchCount}`);
    console.log(`No match: ${noMatchCount}`);
    console.log(`Section headers: ${skippedCount}`);
    console.log(`Output written to: ${outputPath}\n`);
}

/**
 * Main function
 */
function main() {
    const args = process.argv.slice(2);

    if (args.length < 3) {
        console.log('Usage: node match-numbers.js <numbers.txt> <info_name.txt> <info_section.txt>');
        console.log('');
        console.log('Example:');
        console.log('  node match-numbers.js txt/numbers.txt txt/info_name.txt txt/info_section.txt');
        console.log('');
        console.log('Output files will be created with "_numbered" suffix in the same directory');
        process.exit(1);
    }

    const numbersFile = args[0];
    const infoNameFile = args[1];
    const infoSectionFile = args[2];

    // Check if files exist
    if (!fs.existsSync(numbersFile)) {
        console.error(`Error: File not found: ${numbersFile}`);
        process.exit(1);
    }
    if (!fs.existsSync(infoNameFile)) {
        console.error(`Error: File not found: ${infoNameFile}`);
        process.exit(1);
    }
    if (!fs.existsSync(infoSectionFile)) {
        console.error(`Error: File not found: ${infoSectionFile}`);
        process.exit(1);
    }

    console.log('=== Processing Files ===\n');

    // Parse numbers file
    console.log(`Parsing ${numbersFile}...`);
    const numbersData = parseNumbersFile(numbersFile);
    console.log(`Loaded ${numbersData.length} items from numbers file\n`);

    // Process info_name
    console.log(`Processing ${infoNameFile}...`);
    const outputName = infoNameFile.replace('.txt', '_numbered.txt');
    processInfoFile(infoNameFile, numbersData, outputName);

    // Process info_section
    console.log(`Processing ${infoSectionFile}...`);
    const outputSection = infoSectionFile.replace('.txt', '_numbered.txt');
    processInfoFile(infoSectionFile, numbersData, outputSection);

    console.log('=== Complete ===');
}

// Run the program
if (require.main === module) {
    try {
        main();
    } catch (error) {
        console.error('Error:', error.message);
        process.exit(1);
    }
}

module.exports = {
    levenshteinDistance,
    similarityRatio,
    normalizeString,
    findBestMatch,
    parseNumbersFile,
    processInfoFile,
    isSectionHeader
};
