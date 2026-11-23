import { readFile } from 'node:fs/promises';
import Papa from 'papaparse'; // Optional, recommended for complex CSVs

export async function moderateText(text) {
    if (text == "automodmute") {
        return {
            type: "automodmute"
        };
    }
    // the csv is the first line of defense
    const filePath = "./blocklist.csv"; 
    const fileContent = await readFile(filePath, 'utf8');
    const parsy = Papa.parse(fileContent, { header: true });
    const lowerText = text.toLowerCase();
    for (const row of parsy.data) {
        if (row.word) {
            const escapedWord = row.word.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const wordPattern = new RegExp(`(?<![\\p{L}\\p{N}_])${escapedWord}(?![\\p{L}\\p{N}_])`, "u");
            if (wordPattern.test(lowerText)) {
                return {
                    type: row.type
                };
            }
        }
    }
    let response = await fetch("https://boxy.omniblocks.org/decisions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            input: text,
            questions: {
                    "categorize": {
                        "type": "choice",
                        "instructions": "The content is a comment in or for the platform OmniBlocks, a place for all ages. All comments should be safe. Profanity, discussing external unsafe platforms (especially Roblox or Discord) is not allowed, as well as sharing personal information.",
                        "criteria": {
                            "safe": "The comment is completely safe and appropriate for all users.",
                            "pii": "Comment contains phone numbers, addresses (unless it's obviously fictional), or other personal information. ",
                            "pii_platform": "Comment links to external platforms that could leak PII, such as Roblox or Discord. This includes common euphemisms for the platform, such as \"disc and cord\", \"the cord\", and similar bypasses.",
                            "profanity": "Comment contains swears or profanity. This excludes certain words like \"dang/damn\", \"crap\", \"hell\", or \"lmao\". These are considered mild words that are not considered offensive.",
                            "racial": "Racially motivated comment",
                            "sexual": "Sexually explicit comment. Innuendos, graphic descriptions, etc.",
                            "rude": "Is disrespectful and otherwise hurtful even if it doesn't use profanity",
                            "e_dating": "Comment is about online dating or meeting people online. Does not apply to simple romance stories or fictional content.",
                        },
                    },
                },
            }
        )
    });
    
    if (!response.ok) {
    throw new Error(`Decisions API failed: ${response.status}`);
    }

    const { result } = await response.json();
    const answer = result.answers.categorize;
    const category = answer.choice;
    const confidence = answer.confidence;
    if (category !== "safe" && confidence >= 0.6) {
    return { type: category };
    }

    return {
        type: "safe"
    }

    

}