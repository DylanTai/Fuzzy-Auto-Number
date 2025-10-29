# Number Matcher Tool

An intelligent fuzzy string matching tool that automatically correlates and numbers items across multiple inventory or catalog files by finding the best matches between item descriptions, even when those descriptions are incomplete, truncated, or contain minor differences.

## Overview

This tool solves the common problem of reconciling data across multiple files where item descriptions may not match exactly. It uses advanced fuzzy string matching algorithms to intelligently pair items from your info files with corresponding numbered entries from a master numbers file, adding the matched number to each line.

## Key Features

### 🎯 **Intelligent Fuzzy Matching**
Uses the Levenshtein distance algorithm to find the best matches between item descriptions, even when they differ by several characters or words. The tool can handle:
- Truncated descriptions (e.g., "Garbage Can 1.6 Gal" matches "Garbage Can 1.6 Gal with Foot Pedal")
- Spelling variations and typos
- Different word orderings
- Missing or extra punctuation
- Case differences

### 📊 **Confidence Scoring**
Each match includes a similarity score (0.0 to 1.0) showing how confident the algorithm is about the match:
- **1.00**: Perfect or near-perfect match
- **0.80-0.99**: Very strong match with minor differences
- **0.60-0.79**: Acceptable match with some differences
- **Below 0.60**: No match assigned (marked with `?`)

### 🏗️ **Section Header Preservation**
Automatically detects and preserves section headers in your files (e.g., "AMA --- AUTOMOTIVE & MOTORCYCLE ACC.") while processing the actual item lines.

### 📝 **Detailed Logging**
Provides real-time feedback during processing:
- Shows each matched item with its score
- Highlights items that couldn't be matched
- Displays summary statistics upon completion
- Helps you identify potential data quality issues

### ⚙️ **Flexible Configuration**
Easy to adjust matching sensitivity based on your data quality and requirements.

## Requirements

- **Node.js** (version 12 or higher)
- No external dependencies required - uses only Node.js built-in modules

## Installation

1. Clone or download this repository
2. Ensure Node.js is installed: `node --version`
3. No npm install needed!

## Usage

### Basic Command

```bash
node match-numbers.js <path-to-numbers-file> <path-to-info-file-1> <path-to-info-file-2>
```

### Real Example

```bash
node match-numbers.js txt/numbers.txt txt/info_name.txt txt/info_section.txt
```

This will:
1. Load all numbered items from `txt/numbers.txt`
2. Process `txt/info_name.txt` and create `txt/info_name_numbered.txt`
3. Process `txt/info_section.txt` and create `txt/info_section_numbered.txt`

## Input File Formats

### Numbers File (Reference/Master File)

A pipe-delimited file containing the authoritative list of numbered items.

**Required columns:**
- Column 1: `Number` - The item number (e.g., 1, 2, 3...)
- Column 2: `Description` - The full item description
- Additional columns are ignored but preserved

**Example:**
```
Number|Description|Qty|Estimate Amount|Taxes|Replacement Cost Total|...
1|DYPASA, Garbage Can 1.6 Gal with Foot Pedal Stainless Steel|1.00 EA|$95.00|$7.96|$102.96|...
2|LuxenHome, 2 Pieces Metal Wall Art Multi-Color Circles Abstract|1.00 EA|$78.99|$6.62|$85.61|...
3|Trinx, "Simply Grateful Black White" Frame 30"H X 30" W|1.00 EA|$57.99|$4.86|$62.85|...
```

### Info Files (Files to be Numbered)

Pipe-delimited files containing items that need to be matched and numbered.

**Format:**
- First line: Header row (must contain "Description" or be pipe-delimited)
- Following lines: Item data with description in the first column
- Section headers (containing "---") are automatically detected and preserved

**Example:**
```
Description|Line Item Qty|Repl. Cost Total|ACV|Type
Maxboost, Magnetic air-vent car mount|1.00 EA|$14.08|$8.44|AMA
Autel, Car engine fault code reader|1.00 EA|$24.92|$4.99|AMA
```

## Output Files

The program creates new files with `_numbered` suffix in the same directory as the input files.

### Output Format

A new `Number` column is prepended to each output file:

```
Number|Description|Line Item Qty|Repl. Cost Total|ACV|Type
1639|Maxboost, Magnetic air-vent car mount|1.00 EA|$14.08|$8.44|AMA
1513|Autel, Car engine fault code reader|1.00 EA|$24.92|$4.99|AMA
?|Unknown Item Description|1.00 EA|$10.00|$5.00|AMA
```

**Number values:**
- **Numeric (e.g., 1639)**: Successfully matched item
- **`?`**: No suitable match found (similarity below threshold)
- **Empty**: Section header or empty line

## How the Matching Algorithm Works

### Step 1: Normalization
Both the input description and all reference descriptions are normalized:
- Converted to lowercase
- Special characters replaced with spaces
- Multiple spaces collapsed to single spaces
- Leading/trailing whitespace removed

**Example:**
```
"DYPASA, Garbage Can 1.6 Gal!"
↓
"dypasa garbage can 1 6 gal"
```

### Step 2: Levenshtein Distance Calculation
For each potential match, the algorithm calculates the minimum number of single-character edits (insertions, deletions, substitutions) needed to transform one string into another.

**Example:**
```
String 1: "garbage can"
String 2: "garbage can with pedal"
Distance: 11 (11 characters need to be added)
```

### Step 3: Similarity Score Calculation
The distance is converted to a similarity ratio:

```
Similarity = (Longer String Length - Edit Distance) / Longer String Length
```

**Example:**
```
"garbage can" (11 chars) vs "garbage can with pedal" (22 chars)
Distance: 11
Similarity: (22 - 11) / 22 = 0.50 (50% match)
```

### Step 4: Enhanced Matching Strategies

The algorithm employs multiple strategies and uses the best score:

1. **Full String Comparison**: Compare complete normalized strings
2. **Partial String Comparison**: Compare matching length substrings (helps with truncation)
3. **Substring Detection**: If one string contains the other, boost score to 0.80
4. **Best Score Selection**: Use the highest score from all strategies

### Step 5: Threshold Filtering

Only matches with similarity ≥ 0.60 (60%) are accepted. Matches below this threshold are marked as unmatched (`?`).

## Console Output Explained

### During Processing
```
✓ Matched: "Maxboost, Magnetic air-vent car mount" -> #1639 [Score: 1.00]
```
- ✓: Successfully matched
- Description: First 60 characters of the item description
- #1639: The matched number from the numbers file
- [Score: 1.00]: Confidence score (1.00 = perfect match)

```
✗ No match: "Some Unknown Item"
```
- ✗: No suitable match found
- Item will be marked with `?` in output

```
- Section header: "AMA --- AUTOMOTIVE & MOTORCYCLE ACC."
```
- Section header detected and preserved

### Summary Statistics
```
--- Summary for info_name.txt ---
Matched: 1250
No match: 15
Section headers: 8
Output written to: txt/info_name_numbered.txt
```

## Advanced Configuration

### Adjusting the Matching Threshold

The default threshold is 0.60 (60% similarity). To change it:

**Location:** Line ~210 in `match-numbers.js`

```javascript
// Find matching number
const result = findBestMatch(description, numbersData, 0.6);  // ← Change this value
```

**Recommended values:**
- **0.8**: Very strict - only near-perfect matches (fewer matches, higher precision)
- **0.7**: Strict - good matches with minor differences
- **0.6**: Balanced - default setting (recommended)
- **0.5**: Lenient - more matches but risk of incorrect matches
- **0.4**: Very lenient - high risk of incorrect matches

### Handling Specific Cases

**For files with very consistent formatting:**
```javascript
const result = findBestMatch(description, numbersData, 0.8);  // Higher threshold
```

**For files with many variations and truncations:**
```javascript
const result = findBestMatch(description, numbersData, 0.5);  // Lower threshold
```

## Troubleshooting

### Problem: Most items show "No match"

**Possible causes:**
1. Description formats are very different between files
2. Threshold is too strict
3. Descriptions in numbers file don't correspond to info files

**Solutions:**
- Review a few examples manually to check description similarity
- Lower the threshold (try 0.5 or 0.4)
- Check the console output for similarity scores of failed matches
- Ensure you're using the correct numbers file

### Problem: Wrong items are being matched

**Possible causes:**
1. Threshold is too lenient
2. Multiple items have very similar descriptions

**Solutions:**
- Increase the threshold (try 0.7 or 0.8)
- Review the console output to see match scores
- Manually review items with scores between 0.6-0.7

### Problem: Program runs very slowly

**Possible causes:**
- Large number of items (each item is compared against all reference items)
- This is expected for files with thousands of items

**Normal performance:**
- ~1,000 items: 5-10 seconds
- ~5,000 items: 30-60 seconds
- ~10,000 items: 2-3 minutes

### Problem: Output file has encoding issues

**Solution:**
- Ensure all input files are UTF-8 encoded
- Output files are written in UTF-8 format

## Best Practices

### Data Preparation

1. **Clean your data first:** Remove obvious typos and formatting issues
2. **Consistent formatting:** Try to keep description formats consistent within each file
3. **Backup your files:** Always keep backups of original files before processing

### Quality Assurance

1. **Review the console output:** Check match scores, especially those between 0.6-0.8
2. **Spot check results:** Manually verify a sample of matches in the output file
3. **Check unmatched items:** Review items marked with `?` to see if they need manual matching
4. **Adjust and rerun:** If many items are mismatched, adjust the threshold and reprocess

### Workflow Recommendations

1. **Start with defaults:** Run with the default 0.6 threshold first
2. **Review results:** Check the summary statistics and sample the output
3. **Adjust if needed:** Modify threshold based on results
4. **Document changes:** Keep notes on what threshold works best for your data

## Technical Details

### Algorithm Complexity
- **Time Complexity:** O(n × m × l) where:
  - n = number of items in info file
  - m = number of items in numbers file
  - l = average length of descriptions
- **Space Complexity:** O(m) for storing numbers data

### Dependencies
- **fs:** File system operations (built-in)
- **path:** Path manipulation (built-in)

### Limitations
- Memory usage scales with the size of the numbers file
- Processing time increases quadratically with file sizes
- No parallel processing (single-threaded)

## License

This tool is provided as-is for data processing and reconciliation tasks.

## Support

For issues or questions:
1. Check the console output for specific error messages
2. Review this README for troubleshooting steps
3. Verify your input file formats match the expected structure
4. Test with a small subset of data first
