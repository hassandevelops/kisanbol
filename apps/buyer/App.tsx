import React, { useEffect, useState } from "react";
import {
  BackHandler,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  View,
} from "react-native";
import { Language, translations } from "./src/i18n";
import { s } from "./src/styles";
import { money, weight } from "./src/demo";
import { useCatalogue } from "./src/catalogue";

type Tab = "browse" | "cart" | "tracking" | "account";
export default function App() {
  const { growers, produce, live } = useCatalogue();
  const [language, setLanguage] = useState<Language>("en");
  const [tab, setTab] = useState<Tab>("browse");
  const [farmer, setFarmer] = useState<number | null>(null);
  const [mode, setMode] = useState<"personal" | "business">("personal");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [basket, setBasket] = useState<Record<string, number>>({});
  const t = translations[language],
    index = language === "en" ? 0 : 1,
    rtl = language === "ur";
  const row = {
    flexDirection: rtl ? ("row-reverse" as const) : ("row" as const),
  };
  const text = {
    textAlign: rtl ? ("right" as const) : ("left" as const),
    writingDirection: rtl ? ("rtl" as const) : ("ltr" as const),
  };
  const selectTab = (next: Tab) => {
    setFarmer(null);
    setTab(next);
  };
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (farmer !== null) {
          setFarmer(null);
          return true;
        }
        if (tab !== "browse") {
          setTab("browse");
          return true;
        }
        return false;
      },
    );
    return () => subscription.remove();
  }, [farmer, tab]);
  const button = (
    label: string,
    action: () => void,
    disabled = false,
    secondary = false,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={action}
      style={({ pressed }) => [
        s.button,
        secondary && s.secondary,
        disabled && s.disabled,
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={[s.buttonText, secondary && { color: "#204333" }]}>
        {label}
      </Text>
    </Pressable>
  );
  const title = (heading: string, intro?: string) => (
    <>
      <Text
        accessibilityRole="header"
        style={[s.title, text, rtl && { lineHeight: 58 }]}
      >
        {heading}
      </Text>
      {intro && <Text style={[s.intro, text]}>{intro}</Text>}
    </>
  );
  const notice = (
    <View style={s.notice}>
      <Text style={[s.muted, text]}>{t.unavailable}</Text>
    </View>
  );
  const cards = (farmerIndex?: number) => {
    const items = produce.filter(
      (p) =>
        (farmerIndex === undefined || p.grower === farmerIndex) &&
        (farmerIndex !== undefined ||
          category === "all" ||
          p.category === category) &&
        (farmerIndex !== undefined ||
          p.name.join(" ").toLowerCase().includes(query.toLowerCase())),
    );
    return (
      <View style={[s.grid, row]}>
        {items.map((p) => (
          <View key={p.id} style={s.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t.shop}: ${growers[p.grower].name[index]}`}
              onPress={() => setFarmer(p.grower)}
            >
              <View style={[s.art, { backgroundColor: p.color }]}>
                <Text style={s.emoji}>{p.art}</Text>
                <Text style={s.sample}>{t.sample}</Text>
              </View>
              <View style={s.cardBody}>
                <Text style={[s.productName, text]}>{p.name[index]}</Text>
                <Text style={[s.farmer, text]}>
                  {growers[p.grower].name[index]}
                </Text>
                <Text style={[s.price, text]}>
                  {money(p.price_per_kg_paisa, language)}{" "}
                  <Text style={s.muted}>{t.perkg}</Text>
                </Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t.add}: ${p.name[index]}`}
              onPress={() =>
                setBasket((b) => ({ ...b, [p.id]: (b[p.id] ?? 0) + 1000 }))
              }
              style={s.add}
            >
              <Text style={s.addText}>
                {basket[p.id] ? `${t.added} +` : `${t.add} +`}
              </Text>
            </Pressable>
          </View>
        ))}
        {!items.length && (
          <View style={s.empty}>
            <Text style={[s.intro, text]}>{t.noResults}</Text>
            {button(
              t.clear,
              () => {
                setQuery("");
                setCategory("all");
              },
              false,
              true,
            )}
          </View>
        )}
      </View>
    );
  };
  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="dark-content" />
      <View style={s.app}>
        <Text
          accessibilityRole="text"
          style={{ textAlign: "center", fontSize: 12, paddingVertical: 4, color: live ? "#2f6b2f" : "#8a5a00", backgroundColor: live ? "#e3f1e0" : "#fbefd5" }}
        >
          {live ? "Live listings from KisanBol farmers" : "Demo data (API not reachable)"}
        </Text>
        <View style={[s.header, row]}>
          <Text accessibilityRole="header" style={s.brand}>
            ❋ {t.brand}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.locale}
            onPress={() => setLanguage(rtl ? "en" : "ur")}
            style={s.language}
          >
            <Text style={s.languageText}>{rtl ? "English" : "اردو"}</Text>
          </Pressable>
        </View>
        <Text style={[s.demo, text]}>{t.demo}</Text>
        <ScrollView
          key={`${tab}-${farmer}`}
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
        >
          {farmer !== null ? (
            <>
              {button(`‹ ${t.back}`, () => setFarmer(null), false, true)}
              <View style={s.farmHero}>
                <Text style={s.farmArt}>☀</Text>
                <Text style={[s.eyebrow, text]}>{t.grower}</Text>
                {title(growers[farmer].name[index])}
                <Text style={[s.intro, text]}>
                  {growers[farmer].village[index]}
                </Text>
                {growers[farmer].verified && (
                  <Text style={s.verified}>✓ {t.verified}</Text>
                )}
              </View>
              <Text style={[s.intro, text]}>{t.farmerStory}</Text>
              <Text accessibilityRole="header" style={[s.sectionTitle, text]}>
                {t.harvest}
              </Text>
              {cards(farmer)}
            </>
          ) : (
            <>
              {tab === "browse" && (
                <>
                  <View style={[s.modeBar, row]}>
                    {(["personal", "business"] as const).map((m) => (
                      <Pressable
                        key={m}
                        accessibilityRole="button"
                        accessibilityState={{ selected: mode === m }}
                        onPress={() => setMode(m)}
                        style={[s.mode, mode === m && s.modeSelected]}
                      >
                        <Text
                          style={[s.modeText, mode === m && { color: "#fff" }]}
                        >
                          {t[m]}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <View style={s.hero}>
                    <Text style={[s.eyebrow, text]}>{t.eyebrow}</Text>
                    {title(t.title, t.intro)}
                    <Text style={[s.location, text]}>⌁ {t.location}</Text>
                  </View>
                  {mode === "business" && (
                    <View style={s.notice}>
                      <Text style={[s.muted, text]}>{t.businessNote}</Text>
                    </View>
                  )}
                  <TextInput
                    accessibilityLabel={t.search}
                    value={query}
                    onChangeText={setQuery}
                    placeholder={t.search}
                    placeholderTextColor="#6d7867"
                    style={[s.search, text]}
                  />
                  <View style={[s.categories, row]}>
                    {(["all", "vegetables", "fruit"] as const).map((c) => (
                      <Pressable
                        key={c}
                        accessibilityRole="button"
                        accessibilityState={{ selected: category === c }}
                        onPress={() => setCategory(c)}
                        style={[s.chip, category === c && s.selectedChip]}
                      >
                        <Text style={s.chipText}>{t[c]}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Text
                    accessibilityRole="header"
                    style={[s.sectionTitle, text]}
                  >
                    {t.fresh}
                  </Text>
                  {cards()}
                  <Text style={[s.footnote, text]}>{t.transparency}</Text>
                </>
              )}
              {tab === "cart" && (
                <>
                  {title(t.basketTitle, t.basketHint)}
                  {Object.keys(basket).length ? (
                    <>
                      {produce
                        .filter((p) => basket[p.id])
                        .map((p) => (
                          <View key={p.id} style={s.basketRow}>
                            <View style={[s.basketTop, row]}>
                              <Text style={s.basketEmoji}>{p.art}</Text>
                              <View style={{ flex: 1 }}>
                                <Text style={[s.productName, text]}>
                                  {p.name[index]}
                                </Text>
                                <Text style={[s.farmer, text]}>
                                  {growers[p.grower].name[index]}
                                </Text>
                              </View>
                            </View>
                            <View style={[s.quantityRow, row]}>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`${t.decrement}: ${p.name[index]}`}
                                disabled={basket[p.id] <= 1000}
                                accessibilityState={{
                                  disabled: basket[p.id] <= 1000,
                                }}
                                onPress={() =>
                                  setBasket((b) => ({
                                    ...b,
                                    [p.id]: b[p.id] - 1000,
                                  }))
                                }
                                style={s.quantity}
                              >
                                <Text>−</Text>
                              </Pressable>
                              <Text accessibilityLabel={t.quantity}>
                                {weight(basket[p.id], language)}
                              </Text>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`${t.increment}: ${p.name[index]}`}
                                onPress={() =>
                                  setBasket((b) => ({
                                    ...b,
                                    [p.id]: b[p.id] + 1000,
                                  }))
                                }
                                style={s.quantity}
                              >
                                <Text>+</Text>
                              </Pressable>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`${t.remove}: ${p.name[index]}`}
                                onPress={() =>
                                  setBasket((b) => {
                                    const next = { ...b };
                                    delete next[p.id];
                                    return next;
                                  })
                                }
                                style={s.remove}
                              >
                                <Text style={s.muted}>{t.remove}</Text>
                              </Pressable>
                            </View>
                          </View>
                        ))}
                      {notice}
                      {button(t.checkout, () => {}, true)}
                    </>
                  ) : (
                    <View style={s.empty}>
                      <Text style={s.emptyArt}>♧</Text>
                      <Text style={s.sectionTitle}>{t.empty}</Text>
                      <Text style={[s.intro, text]}>{t.emptyHint}</Text>
                      {button(t.start, () => selectTab("browse"))}
                    </View>
                  )}
                </>
              )}
              {tab === "tracking" && (
                <>
                  {title(t.ordersTitle, t.ordersHint)}
                  <View style={s.empty}>
                    <Text style={s.emptyArt}>⌁</Text>
                    <Text style={[s.intro, text]}>{t.empty}</Text>
                    {button(t.start, () => selectTab("browse"))}
                  </View>
                  {notice}
                </>
              )}
              {tab === "account" && (
                <>
                  {title(t.accountTitle, t.accountHint)}
                  <View style={s.accountModes}>
                    {(["personal", "business"] as const).map((m) => (
                      <Pressable
                        key={m}
                        accessibilityRole="button"
                        accessibilityState={{ selected: mode === m }}
                        onPress={() => setMode(m)}
                        style={[
                          s.accountMode,
                          mode === m && {
                            borderColor: "#315e3f",
                            backgroundColor: "#edf2e3",
                          },
                        ]}
                      >
                        <Text style={[s.productName, text]}>
                          {mode === m ? "● " : "○ "}
                          {t[m]}
                        </Text>
                        <Text style={[s.intro, text]}>
                          {m === "personal" ? t.personalHint : t.businessHint}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  {button(t.login, () => {}, true)}
                  {notice}
                </>
              )}
            </>
          )}
        </ScrollView>
        <View style={[s.nav, row]}>
          {(["browse", "cart", "tracking", "account"] as const).map(
            (item, i) => (
              <Pressable
                key={item}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === item }}
                accessibilityLabel={`${t[item]}${item === "cart" ? ` (${Object.keys(basket).length})` : ""}`}
                onPress={() => selectTab(item)}
                style={s.navItem}
              >
                <Text style={[s.navIcon, tab === item && s.active]}>
                  {["❋", "▢", "⌁", "♙"][i]}
                </Text>
                <Text style={[s.navLabel, tab === item && s.active]}>
                  {t[item]}
                  {item === "cart" && Object.keys(basket).length
                    ? ` (${Object.keys(basket).length})`
                    : ""}
                </Text>
              </Pressable>
            ),
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}
