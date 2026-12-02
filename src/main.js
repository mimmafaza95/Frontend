import { createApp } from "vue";
import { createPinia } from "pinia";

import App from "./App.vue";
import router from "./router";
import ApiService from "./service/ApiService";
import WSelect from "./components/ui/WSelect.vue";
import reveal from "./directives/reveal";
import tooltip from "./directives/tooltip";
import "./assets/css/main.css";
import "bootstrap-icons/font/bootstrap-icons.css";

const app = createApp(App);
const pinia = createPinia();

app.component("WSelect", WSelect);
app.directive("reveal", reveal);
app.directive("tooltip", tooltip);

const url = new URL(window.location.href);
const impersonateToken = url.searchParams.get("impersonate");
if (impersonateToken) {
  ApiService.setImpersonateToken(impersonateToken);
  url.searchParams.delete("impersonate");
  window.history.replaceState({}, "", url.pathname + url.search + url.hash);
}

app.use(pinia);
app.use(router);

ApiService.init(app, router);
ApiService.setHeader();

app.mount("#app");
