import fs from "fs";
import path from "path";

export type TagInput = {
    title?: string;
    artist?: string;
    album?: string;
    year?: string | number;
    genre?: string;
    coverPath?: string;
};

export async function readMetadata(filePath: string) {
    const { parseFile } = await import("music-metadata");
    const meta = await parseFile(filePath);
    return meta.common;
}

export async function writeTags(filePath: string, input: TagInput): Promise<boolean> {
    const { MediaFile } = await import("music-metadata");
    const file = await MediaFile.open(filePath);
    const common = file.metadata.common;

    if (input.title) common.title = String(input.title);
    if (input.artist && String(input.artist) !== common.artist) {
        common.artist = String(input.artist);
        if (common.artists) common.artists = [common.artist];
    }
    if (input.album) common.album = String(input.album);
    if (input.year && String(input.year) !== String(common.year ?? "")) {
        // Keep a full release date when the year is unchanged.
        common.date = String(input.year);
        common.year = Number(input.year) || undefined;
    }
    if (input.genre && String(input.genre) !== (common.genres ?? []).join(", ")) {
        common.genres = [String(input.genre)];
    }

    if (input.coverPath) {
        const abs = path.resolve(input.coverPath);
        if (fs.existsSync(abs)) {
            const buf = fs.readFileSync(abs);
            common.picture = [{
                format: abs.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg",
                type: "Cover (front)",
                description: "Cover",
                data: buf
            }];
        } else {
            console.warn(`⚠️ Kapak bulunamadı: ${abs}`);
        }
    }

    // Legacy ID3v2.2/v2.3 or ID3v1-only tags are rewritten as a single ID3v2.4 tag.
    const tagTypes = file.metadata.format.tagTypes ?? [];
    const legacy = !tagTypes.includes("ID3v2.4") && tagTypes.some(t => /^ID3v(1|2\.[23])$/.test(t));
    await file.save({ replaceId3: legacy });
    return true;
}
