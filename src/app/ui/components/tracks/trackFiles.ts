export function trackFileType(path: string): string {
  const name = path.toLowerCase().replace(/(\.(?:bed|vcf|gff3?|gtf))\.gz$/, "$1");
  if (/\.(bedgraph|bdg)(\.gz)?$/.test(name)) return "bedGraph";
  if (name.endsWith(".bw") || name.endsWith(".bigwig")) return "BigWig";
  const extension = name.split(".").at(-1);
  return /\.(?:bed|vcf|gff3?|gtf|bam)$/.test(name) ? extension!.toUpperCase() : "";
}

export function trackDisplayName(path: string): string {
  const filename = path.replaceAll("\\", "/").split("/").at(-1) ?? path;
  return filename.replace(/\.(?:bedgraph|bdg|bed|vcf|gff3?|gtf)(?:\.gz)?$|\.(?:bam|bw|bigwig)$/i, "") || filename;
}

export function trackFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let unit = 0;
  while (bytes >= 1024 && unit < units.length - 1) {
    bytes /= 1024;
    unit++;
  }
  return `${Number(bytes.toFixed(unit && bytes < 100 ? 1 : 0))} ${units[unit]}`;
}
