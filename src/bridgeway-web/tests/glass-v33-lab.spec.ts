import { expect, test } from "@playwright/test";

test.skip(!!process.env.CI, "development-only design lab");

test("glass lab variants and accessible material controls", async ({ page }) => {
 await page.goto("/ui-lab/glass-v33");
 const workspace=page.getByTestId("glass-workspace");
 await expect(workspace).toBeVisible();
 for(const mode of ["Original","V3.2 glass","Glass material","V57 composition","V42 CRM","Expandable rail","Mobile dock","Combined V3.3"]){
  await page.getByRole("button",{name:mode,exact:true}).click();
  await expect(workspace).toHaveAttribute("data-variant",mode);
 }
 await page.getByLabel("Panel opacity").fill("80");
 await expect(workspace).toHaveCSS("--lab-alpha","80%");
 await page.getByLabel("Reduced transparency").check();
 await expect(workspace).toHaveAttribute("data-solid","true");
 await page.getByLabel("Reduced motion").check();
 await page.getByRole("button",{name:"Collapse navigation"}).click();
 await expect(workspace).toHaveAttribute("data-narrow","true");
});

test("synthetic referral workbench, chart values and admin separation",async({page})=>{
 await page.goto("/ui-lab/glass-v33");
 const workspace=page.getByTestId("glass-workspace");
 await workspace.getByRole("button",{name:"Month 1: 32",exact:true}).click();
 await expect(workspace.getByText("Month 1: 32 referrals")).toBeVisible();
 await workspace.getByRole("button",{name:"Referrals",exact:true}).first().click();
 await workspace.getByLabel("Search referrals").fill("Alex");
 await expect(workspace.getByText("Alex Morgan")).toBeVisible();
 await expect(workspace.getByText("Jordan Lee")).toHaveCount(0);
 await workspace.getByRole("button",{name:/Alex Morgan/}).click();
 await workspace.getByLabel("Status",{exact:true}).selectOption("Completed");
 await workspace.getByRole("button",{name:"Close details"}).click();
 await expect(workspace.getByRole("button",{name:/Alex Morgan/})).toContainText("Completed");
 await page.getByRole("button",{name:"Platform admin",exact:true}).click();
 await expect(workspace.getByRole("navigation",{name:"Platform navigation"})).toBeVisible();
 await expect(workspace.getByText("Alex Morgan")).toHaveCount(0);
 await expect(workspace.getByRole("button",{name:"Businesses",exact:true})).toBeVisible();
});

test("mobile dock and layout remain usable",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto("/ui-lab/glass-v33");
 await page.getByRole("button",{name:"Mobile",exact:true}).click();
 const workspace=page.getByTestId("glass-workspace");
 await expect(workspace).toHaveAttribute("data-mobile","true");
 const nav=workspace.getByRole("navigation",{name:"Business navigation"});
 await expect(nav).toBeVisible();
 for(const button of await nav.getByRole("button").all()){
  if(await button.isVisible()){const bounds=await button.boundingBox();expect(bounds?.height).toBeGreaterThanOrEqual(44);expect(bounds?.width).toBeGreaterThanOrEqual(44);}
 }
 await nav.getByRole("button",{name:"Network",exact:true}).click();
 await expect(workspace.getByRole("heading",{name:"Demo referral partners"})).toBeVisible();
});
