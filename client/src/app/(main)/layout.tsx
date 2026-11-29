import type { ReactNode } from "react";
import Navbar from "@/components/modules/navbar/navbar";
import ScrollToTop from "@/components/modules/scrollTop";
import Footer from "@/components/modules/footer/footer";
import { SnowProvider } from "@/components/modules/snowMode";
export default function MainLayout({ children }: { children: ReactNode }) {
    return (
        <SnowProvider>
            <Navbar />
            <ScrollToTop />
            <main id="main" className="storefront-main">{children}</main>
            <Footer />
        </SnowProvider>
    );
}
