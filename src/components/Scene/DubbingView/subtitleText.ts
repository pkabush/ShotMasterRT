export function subtitleCues(source: string) {
    const text = source.replace(/\r\n?/g, "\n").trim();
    return text.split(/\n[ \t]*\n+/).flatMap(block => {
        if (/^(NOTE|STYLE|REGION)(?:\s|$)/.test(block)) return [];
        const lines = block.split("\n");
        const timing = lines.findIndex(line => line.includes("-->"));
        if (timing < 0 && text.includes("-->")) return [];
        const stamp = lines[timing]?.match(/^\s*((?:\d+:)?\d{2}:\d{2}(?:[.,]\d+)?)\s*-->/)?.[1];
        const start = stamp?.replace(",", ".").split(":")
            .reduce((seconds, part) => seconds * 60 + Number(part), 0);
        const content = lines.slice(timing + 1).join("\n").replace(/^WEBVTT[^\n]*/, "");
        const body = cleanText(content);
        return body ? [{ stamp, start, body }] : [];
    });
}

function cleanText(content: string) {
    return content.replace(/<[^>\n]+>/g, "")
        .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
        .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();
}
