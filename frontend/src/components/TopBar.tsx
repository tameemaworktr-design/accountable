import { SearchBox } from "./SearchBox";
import { UserMenu } from "./UserMenu";

/** Stays in view above every page. Its height is allowed for in RecordTable.tsx and Pipeline.tsx. */
export const TopBar = () => (
  <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 bg-page px-8">
    <SearchBox />
    <UserMenu />
  </header>
);
