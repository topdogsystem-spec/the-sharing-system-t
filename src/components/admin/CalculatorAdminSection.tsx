// Admin CRUD screens for the calculator reference tables (food_products +
// competitor_brands). Wired into the existing admin area's "Members"-style
// tab layout. Uses authenticated server functions; no anon writes.
//
// Food products are grouped by product_group in the list (one entry per
// nutritional system). The edit popup shows the shared system fields once,
// then a slider to move between each size (Small / Large / XL ...), each with
// its own pricing fields. Saving writes every size row in one go.

import { FoodProductsAdmin } from "./FoodProductsAdmin";
import { CompetitorBrandsAdmin } from "./CompetitorBrandsAdmin";

export function CalculatorAdminSection() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <FoodProductsAdmin />
      <CompetitorBrandsAdmin />
    </div>
  );
}

export { FoodProductsAdmin, CompetitorBrandsAdmin };
