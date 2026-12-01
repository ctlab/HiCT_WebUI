import { onBeforeUnmount, ref } from "vue";
import type { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";

export const LINK_FASTA_FOR_TOOL = "hict:link-fasta-for-tool";

export interface ToolFastaLinkRequest {
  manager: ContactMapManager;
  resume: (linked: boolean) => void;
}

export function useToolFastaLink(
  getManager: () => ContactMapManager | undefined,
  refreshReadiness: () => Promise<void>
) {
  const linkingFasta = ref(false);
  let mounted = true;
  onBeforeUnmount(() => { mounted = false; });

  function linkFasta(): void {
    const manager = getManager();
    if (!manager || manager.isDisposed || linkingFasta.value) return;
    linkingFasta.value = true;
    const detail: ToolFastaLinkRequest = {
      manager,
      resume(linked) {
        if (!mounted) return;
        if (linked) void refreshReadiness();
        linkingFasta.value = false;
      },
    };
    const unhandled = window.dispatchEvent(new CustomEvent(LINK_FASTA_FOR_TOOL, {
      cancelable: true,
      detail,
    }));
    if (unhandled) detail.resume(false);
  }

  return { linkingFasta, linkFasta };
}
