import Counter from "@/components/template/index/counter/counter";
import { Suspense } from "react";
import { getHomeProducts } from "@/services/product.service";
import { getCategories } from "@/services/category.service";
import { getLatestComments } from "@/services/comment.service";
import Menu from "@/components/template/index/menu/menu";
import Pairings from "@/components/template/index/pairings/pairings";
import { getMenu } from "@/services/menu.service";
import About from "@/components/template/index/about/about";

import Banner from "@/components/template/index/banner/banner"
import Reviews from "@/components/template/index/reviews/reviews"
import Reservation from "@/components/template/index/reservation/reservation"
import Products from "@/components/template/index/products/products"
import TeaGuideSection from "@/components/template/index/products/teaGuideSection"
import Offers from "@/components/template/index/offers/offers"


export const generateMetadata = async () => {
    return {
        title: "Tea, coffee and a small shop",
        description: "Blue Tea is a cafe and shop: book a table, drink tea and coffee made to order, and take the same leaves home.",
        openGraph: {
            title: "Blue Tea | Tea, coffee and a small shop",
            description: "Blue Tea is a cafe and shop: book a table, drink tea and coffee made to order, and take the same leaves home.",
            url: "/",
            siteName: "Blue Tea",
            images: [
                {
                    url: "/images/og-home.jpg",
                    width: 1200,
                    height: 630,
                },
            ],
            locale: "en_US",
            type: "website",
        },
        twitter: {
            card: "summary_large_image",
            title: "Blue Tea | Tea, coffee and a small shop",
            description: "Blue Tea is a cafe and shop: book a table, drink tea and coffee made to order, and take the same leaves home.",
            images: ["/images/og-home.jpg"],
        },
    };
};

export default async function Home() {
    const [products, comments, categories, menu] = await Promise.all([
        getHomeProducts(),
        getLatestComments(10),
        getCategories(),
        getMenu(),
    ])

    return (
        <div className="home">
            <Banner menu={menu} />
            <Menu sections={menu} />
            <Pairings menu={menu} />
            <Suspense fallback={null}><TeaGuideSection /></Suspense>
            <Products initialPage={products} categories={categories} />
            <Counter />
            <Reservation />
            <About />
            <Offers />
            <Reviews comments={comments} />
        </div>
    );
}
