const PROJECT_KEY = 'pure-erp:project';

function storedProject(): string {
	try {
		return localStorage.getItem(PROJECT_KEY) ?? '';
	} catch {
		return ''; // private mode / blocked storage
	}
}

/** Global UI state shared by the shell (sidebar) and pages. */
class UiStore {
	/** Desktop: collapse sidebar to the icon rail ("Menu Close" variant in Figma). */
	sidebarCollapsed = $state(false);
	/** Tablet/mobile: off-canvas sidebar. */
	mobileNavOpen = $state(false);
	/**
	 * The one company the app works in (PURE Education). Set from the signed-in user once it loads;
	 * queries use it as part of their cache key.
	 */
	business = $state('');
	companyId = $state('');
	#projectId = $state(typeof window === 'undefined' ? '' : storedProject());

	/**
	 * Project picked in the Projects page dropdown (Anime House, GPM…). Sent as X-Project, which only the
	 * Projects module reads. Empty means the main company's own boards. Remembered in this browser.
	 */
	get projectId() {
		return this.#projectId;
	}
	set projectId(id: string) {
		this.#projectId = id;
		try {
			localStorage.setItem(PROJECT_KEY, id);
		} catch {
			/* not remembered, still works for this visit */
		}
	}

	toggleSidebar() {
		this.sidebarCollapsed = !this.sidebarCollapsed;
	}
}

export const ui = new UiStore();
