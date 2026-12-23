import { QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { createBrowserRouter, Outlet, ScrollRestoration } from "react-router";
import { RouterProvider } from "react-router/dom";
import { Toaster } from "sonner";
import { createQueryClient } from "./api/queries";
import { Sidebar } from "./components/Sidebar";
import { Dashboard } from "./pages/Dashboard";
import { NotFound } from "./pages/NotFound";
import { Pipeline } from "./pages/Pipeline";
import { ContactPage, DealPage, OrganizationPage } from "./pages/records";
import { Contacts, Deals, Organizations } from "./pages/tables";

const Layout = () => (
  <div className="grid min-h-screen grid-cols-[224px_minmax(0,1fr)]">
    <Sidebar />
    <main className="arrive min-w-0 px-8 pt-7 pb-10">
      <Outlet />
    </main>
    <ScrollRestoration />
  </div>
);

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <Dashboard /> },
      { path: "/organizations", element: <Organizations /> },
      { path: "/organizations/:id", element: <OrganizationPage /> },
      { path: "/contacts", element: <Contacts /> },
      { path: "/contacts/:id", element: <ContactPage /> },
      { path: "/deals", element: <Deals /> },
      { path: "/deals/:id", element: <DealPage /> },
      { path: "/pipeline", element: <Pipeline /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

export function App() {
  const [client] = useState(createQueryClient);
  return (
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
      <Toaster
        position="bottom-center"
        toastOptions={{
          duration: 6000,
          style: { background: "#073b4c", color: "#fff", border: "none", borderRadius: 12, font: "inherit" },
          actionButtonStyle: { background: "#06d6a0", color: "#073b4c", fontWeight: 600 },
        }}
      />
    </QueryClientProvider>
  );
}
