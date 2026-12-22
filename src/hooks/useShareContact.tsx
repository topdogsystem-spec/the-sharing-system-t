import { createContext, useContext, type ReactNode } from "react";

/**
 * The saved contact a share is being built for, when the member arrived at the
 * library from the contact manager's Share button. Null for ordinary sharing.
 *
 * Provided once around the library so the per-card share hooks can stamp the
 * minted link with the contact without threading a prop through every card.
 */
export type ShareContact = { id: string; name: string } | null;

const ShareContactContext = createContext<ShareContact>(null);

export function ShareContactProvider({
  contact,
  children,
}: {
  contact: ShareContact;
  children: ReactNode;
}) {
  return (
    <ShareContactContext.Provider value={contact}>
      {children}
    </ShareContactContext.Provider>
  );
}

export function useShareContact(): ShareContact {
  return useContext(ShareContactContext);
}
