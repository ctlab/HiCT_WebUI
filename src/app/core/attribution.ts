/*
 * MIT License
 *
 * Copyright (c) 2021-2026 Aleksandr Serdiukov, Anton Zamyatin, Aleksandr Sinitsyn, Vitalii Dravgelis, Zakhar Lobanov, Nikita Zheleznov, Pavel Avdeyev, Nikolay Cherkasov and Computer Technologies Laboratory ITMO University team.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

export type AttributionLink = {
  label: string;
  href: string;
};

export type AttributionEntry = {
  name: string;
  authors: string;
  license: string;
  note?: string;
  citation?: string;
  links?: AttributionLink[];
};

export const hictkCitation = "Rossini R, Paulsen J. hictk: blazing fast toolkit to work with .hic and .cool files. Bioinformatics 2024;40(7):btae408. https://doi.org/10.1093/bioinformatics/btae408";

export const projectAttribution: AttributionEntry = {
  name: "HiCT",
  authors:
    "Aleksandr Serdiukov, Anton Zamyatin, Aleksandr Sinitsyn, Vitalii Dravgelis, Zakhar Lobanov, Nikita Zheleznov, Pavel Avdeyev, Nikolay Cherkasov and Computer Technologies Laboratory ITMO University team.",
  license: "MIT License",
  note: "Hi-C scaffolding, visualization and conversion workstation.",
  links: [
    { label: "HiCT JVM", href: "https://github.com/ctlab/HiCT_JVM" },
    { label: "HiCT WebUI", href: "https://github.com/ctlab/HiCT_WebUI" },
  ],
};

export const runtimeAttributions: AttributionEntry[] = [
  {
    name: "Eclipse Vert.x",
    authors: "Eclipse Foundation and Vert.x contributors.",
    license: "Apache License 2.0",
    note: "HTTP API, routing, concurrency and WebUI serving.",
    links: [{ label: "vertx.io", href: "https://vertx.io/" }],
  },
  {
    name: "HDF5 and JHDF5",
    authors: "The HDF Group, ETH Zurich/CISD and contributors.",
    license: "See bundled upstream notices and dependency metadata.",
    note: "HiCT matrix storage and native HDF5 access.",
    links: [
      { label: "HDF5", href: "https://www.hdfgroup.org/solutions/hdf5/" },
      {
        label: "JHDF5",
        href: "https://unlimited.ethz.ch/spaces/JHDF/overview",
      },
    ],
  },
  {
    name: ".hic conversion (hictk)",
    authors: "Roberto Rossini, Jonas Paulsen and hictk contributors.",
    license: "MIT License",
    citation: hictkCitation,
    links: [{ label: "hictk", href: "https://github.com/paulsengroup/hictk" }],
  },
  {
    name: "minimap2",
    authors: "Heng Li and minimap2 contributors.",
    license: "MIT License",
    note: "FASTA self-alignment for dotplot generation.",
    citation: "Li H. Minimap2: pairwise alignment for nucleotide sequences. Bioinformatics 2018;34(18):3094–3100. https://doi.org/10.1093/bioinformatics/bty191",
    links: [{ label: "minimap2", href: "https://github.com/lh3/minimap2" }],
  },
  {
    name: "NCBI BLAST+",
    authors: "National Center for Biotechnology Information and contributors.",
    license: "Public domain. Bundled dependencies retain their own terms.",
    note: "Sequence search.",
    citation: "Camacho C et al. BLAST+: architecture and applications. BMC Bioinformatics 2009;10:421. https://doi.org/10.1186/1471-2105-10-421",
    links: [
      { label: "BLAST+", href: "https://blast.ncbi.nlm.nih.gov/" },
    ],
  },
  {
    name: "SeqKit",
    authors: "Wei Shen, Botond Sipos, Liuyang Zhao and contributors.",
    license: "MIT; bundled dependencies retain their own notices.",
    note: "Exact and substitution sequence search.",
    citation: "Shen W, Sipos B, Zhao L. SeqKit2: A Swiss army knife for sequence and alignment processing. iMeta 2024;3(3):e191. https://doi.org/10.1002/imt2.191",
    links: [
      { label: "SeqKit", href: "https://github.com/shenwei356/seqkit" },
    ],
  },
  {
    name: "ModDotPlot and ntHash",
    authors:
      "Alexander P. Sweeten, Michael C. Schatz, Adam M. Phillippy; Hamid Mohamadi and ntHash contributors.",
    license:
      "MIT. Colour palettes have separate Apache-2.0 notices and attribution conditions.",
    note: "Sequence identity estimates. Includes colour specifications and designs developed by Cynthia Brewer (colorbrewer.org).",
    citation: "Sweeten AP, Schatz MC, Phillippy AM. ModDotPlot—rapid and interactive visualization of tandem repeats. Bioinformatics 2024;40(8):btae493. https://doi.org/10.1093/bioinformatics/btae493",
    links: [
      { label: "ModDotPlot", href: "https://github.com/marbl/ModDotPlot" },
    ],
  },
  {
    name: "mm2-plus",
    authors:
      "Ghanshyam Chandra, Md Vasimuddin, Sanchit Misra, Chirag Jain and contributors.",
    license: "See bundled upstream license file.",
    note: "Accelerated minimap2-compatible self-alignment for dotplot generation.",
    citation: "Chandra G, Vasimuddin M, Misra S, Jain C. Accelerating minimap2 for whole-genome alignment. Bioinformatics 2026;42(3):btag083. https://doi.org/10.1093/bioinformatics/btag083",
    links: [{ label: "mm2-plus", href: "https://github.com/at-cg/mm2-plus" }],
  },
  {
    name: "HTSJDK and IGV BigWig",
    authors: "Broad Institute, IGV team and contributors.",
    license: "See upstream license metadata.",
    note: "FASTA/sequence and genomic track support.",
    links: [
      { label: "HTSJDK", href: "https://github.com/samtools/htsjdk" },
      { label: "IGV", href: "https://github.com/igvteam/igv" },
    ],
  },
  {
    name: "Apache Commons",
    authors: "Apache Software Foundation and contributors.",
    license: "Apache License 2.0",
    note: "General-purpose JVM utilities.",
    links: [{ label: "Apache Commons", href: "https://commons.apache.org/" }],
  },
  {
    name: "SLF4J, Logback and picocli",
    authors: "QOS.ch, Remko Popma and contributors.",
    license: "See upstream license metadata.",
    note: "Logging and command-line interface.",
    links: [
      { label: "SLF4J", href: "https://www.slf4j.org/" },
      { label: "Logback", href: "https://logback.qos.ch/" },
      { label: "picocli", href: "https://picocli.info/" },
    ],
  },
  {
    name: "Tauri and Electron",
    authors: "Tauri Programme, OpenJS Foundation and contributors.",
    license: "See upstream license metadata.",
    note: "Optional bundled WebUI browser runtimes for portable packages.",
    links: [
      { label: "Tauri", href: "https://tauri.app/" },
      { label: "Electron", href: "https://www.electronjs.org/" },
    ],
  },
  {
    name: "Eclipse Temurin / OpenJDK",
    authors: "Eclipse Adoptium, OpenJDK and contributors.",
    license: "GPLv2 with Classpath Exception and bundled legal notices.",
    note: "Optional Java runtime used by portable HiCT packages.",
    links: [
      { label: "Eclipse Temurin", href: "https://adoptium.net/temurin/" },
    ],
  },
];

export const webAttributions: AttributionEntry[] = [
  {
    name: "Vue, Pinia, Vite and TypeScript",
    authors: "Vue, Vite, TypeScript and open-source contributors.",
    license: "See package metadata.",
    note: "WebUI application framework and build tooling.",
    links: [
      { label: "Vue", href: "https://vuejs.org/" },
      { label: "Pinia", href: "https://pinia.vuejs.org/" },
      { label: "Vite", href: "https://vite.dev/" },
      { label: "TypeScript", href: "https://www.typescriptlang.org/" },
    ],
  },
  {
    name: "Bootstrap, Bootstrap Icons, PrimeVue and PrimeIcons",
    authors: "Bootstrap, PrimeTek and contributors.",
    license: "See package metadata.",
    note: "Interface components, layout and icons.",
    links: [
      { label: "Bootstrap", href: "https://getbootstrap.com/" },
      { label: "Bootstrap Icons", href: "https://icons.getbootstrap.com/" },
      { label: "PrimeVue", href: "https://primevue.org/" },
      { label: "PrimeIcons", href: "https://primevue.org/icons/" },
    ],
  },
  {
    name: "OpenLayers",
    authors: "OpenLayers contributors.",
    license: "See package metadata.",
    note: "Interactive map canvas and genomic track visualization.",
    links: [{ label: "OpenLayers", href: "https://openlayers.org/" }],
  },
  {
    name: "jsPDF, LiteGraph and color-picker libraries",
    authors: "Their respective authors and contributors.",
    license: "See package metadata.",
    note: "Export, rendering-pipeline editing and color controls.",
    links: [
      { label: "jsPDF", href: "https://github.com/parallax/jsPDF" },
      { label: "LiteGraph", href: "https://github.com/jagenjo/litegraph.js" },
      {
        label: "toolcool-color-picker",
        href: "https://github.com/mzusin/toolcool-color-picker",
      },
      {
        label: "vanilla-picker",
        href: "https://github.com/Sphinxxxx/vanilla-picker",
      },
      {
        label: "ColorTranslator",
        href: "https://github.com/elchininet/ColorTranslator",
      },
    ],
  },
];

export const redistributionNotes = [
  "Portable packages keep HiCT, WebUI, Java runtime and optional hictk notices with the release artifact.",
  "When hictk, minimap2 or mm2-plus are bundled, their license and citation files are available under toolchains/<platform>/share.",
  "The Java runtime legal notices are kept under runtime/legal in portable packages.",
  "For exhaustive third-party details, inspect npm package metadata, Gradle dependency metadata and the bundled license folders.",
];

export const licenseText = `MIT License

Copyright (c) 2021-2026 Aleksandr Serdiukov, Anton Zamyatin, Aleksandr Sinitsyn, Vitalii Dravgelis, Zakhar Lobanov, Nikita Zheleznov, Pavel Avdeyev, Nikolay Cherkasov and Computer Technologies Laboratory ITMO University team.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;
