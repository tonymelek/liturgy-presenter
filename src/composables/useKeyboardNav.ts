import { onMounted, onUnmounted } from 'vue';
import { useLiturgyStore } from '@/stores/liturgy';

export function useKeyboardNav() {
  const store = useLiturgyStore();

  function handleKeydown(e: KeyboardEvent) {
    // Don't navigate if typing in an input
    if ((e.target as HTMLElement).tagName === 'INPUT') return;

    switch (e.key) {
      case 'ArrowRight':
      case 'PageDown':
      case ' ':
        e.preventDefault();
        store.navigateSlide(1);
        break;
      case 'ArrowLeft':
      case 'PageUp':
        e.preventDefault();
        store.navigateSlide(-1);
        break;
      case 'ArrowDown':
        e.preventDefault();
        store.navigateSection(1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        store.navigateSection(-1);
        break;
      case 'Home':
        e.preventDefault();
        store.setActiveSection(0);
        break;
      case 'End':
        e.preventDefault();
        store.setActiveSection(store.totalSections - 1);
        break;
      case 'd':
      case 'D':
        // Toggle dark/light theme
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          store.toggleTheme();
        }
        break;
      case 'f':
      case 'F':
        // Focus search
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          const searchInput = document.getElementById('searchInput') as HTMLInputElement;
          searchInput?.focus();
        }
        break;
    }
  }

  onMounted(() => {
    document.addEventListener('keydown', handleKeydown);
  });

  onUnmounted(() => {
    document.removeEventListener('keydown', handleKeydown);
  });

  return { handleKeydown };
}