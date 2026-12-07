import { createApp } from "vue";
// Sonner ships its own stylesheet; load it before ours so overrides win.
import "vue-sonner/style.css";

import App from "./App.vue";
import "./style.css";

createApp(App).mount("#app");
