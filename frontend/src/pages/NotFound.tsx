import { PageTitle, TextLink } from "../components/ui";

/** For an address that doesn't lead anywhere, or a record that has been deleted. */
export const NotFound = ({
  title = "Page not found",
  message = "There's nothing at this address.",
  to = "/",
  back = "Go to the dashboard",
}: {
  title?: string;
  message?: string;
  to?: string;
  back?: string;
}) => (
  <>
    <PageTitle title={title} />
    <div className="panel p-6">
      <p className="mb-3 font-serif text-[22px]">{message}</p>
      <TextLink to={to}>{back}</TextLink>
    </div>
  </>
);
