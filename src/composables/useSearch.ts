import { computed, ref, watch } from 'vue';
import { useLiturgyStore } from '@/stores/liturgy';
import type { LiturgicalBlock } from '@/data/schema';

export function useSearch() {
  const store = useLiturgyStore();
  const searchResults = ref<Array<{ section: typeof store.liturgySections[0]; block: LiturgicalBlock }>>([]);
  const isSearching = ref(false);

  const hasResults = computed(() => searchResults.value.length > 0);

  function performSearch(query: string) {
    const q = query.trim().toLowerCase();
    if (!q) {
      searchResults.value = [];
      isSearching.value = false;
      return;
    }

    isSearching.value = true;
    const matches: Array<{ section: typeof store.liturgySections[0]; block: LiturgicalBlock }> = [];

    // store.liturgySections is now a plain array (not a ref)
    store.liturgySections.forEach((section) => {
      section.blocks.forEach((block) => {
        const lineBits = (block.lines ?? []).flatMap((line) => [
          line.speaker?.en,
          line.speaker?.ar,
          line.text?.en,
          line.text?.ar,
          line.text?.cop,
        ]);
        const haystack = [
          block.title?.en,
          block.title?.ar,
          block.title?.cop,
          block.title?.ph,
          block.text?.en,
          block.text?.ar,
          block.text?.cop,
          block.text?.ph,
          block.speaker?.en,
          block.speaker?.ar,
          ...lineBits,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        if (haystack.includes(q)) {
          matches.push({ section, block });
        }
      });
    });

    searchResults.value = matches;
    isSearching.value = false;
  }

  // Watch store searchQuery and perform search
  watch(() => store.searchQuery, (newQuery) => {
    performSearch(newQuery);
  });

  function highlightText(text: string, query: string): string {
    if (!query || query.length < 2) return text;
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    return text.replace(regex, '<mark class="bg-amber-400 text-stone-950 px-1 rounded font-semibold">$1</mark>');
  }

  return {
    searchResults,
    hasResults,
    isSearching,
    highlightText,
    performSearch,
  };
}