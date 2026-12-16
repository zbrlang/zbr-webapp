export function setTheme(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
  localStorage.setItem("theme", dark ? "dark" : "light");
}
export const toggleTheme = () => setTheme(!document.documentElement.classList.contains("dark"));
