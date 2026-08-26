package com.typingtug;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

class TournamentCatalogServiceTest {
  @Test void adminMayOpenThreeEventsAndTheNewestBecomesSelected() {
    TournamentCatalogService catalog = catalog();
    assertNull(catalog.createEvent("admin", "研发中心秋季打字赛").error);
    assertNull(catalog.createEvent("admin", "产品中心冬季打字赛").error);

    Map<String, Object> state = catalog.publicStateFor("admin");
    assertEquals(3, ((List<?>) state.get("events")).size());
    assertEquals("产品中心冬季打字赛", state.get("name"));
    assertTrue(catalog.createEvent("admin", "第四届内部打字赛").error != null);
  }

  @Test void eventSelectionIsIndependentForEachEmployee() {
    TournamentCatalogService catalog = catalog();
    catalog.identify("employee", "W10001");
    String firstId = String.valueOf(catalog.publicStateFor("admin").get("id"));
    assertNull(catalog.createEvent("admin", "研发中心秋季打字赛").error);
    String secondId = String.valueOf(catalog.publicStateFor("admin").get("id"));

    assertNotEquals(firstId, secondId);
    assertEquals(firstId, catalog.publicStateFor("employee").get("id"));
    assertNull(catalog.selectEvent("employee", secondId).error);
    assertEquals(secondId, catalog.publicStateFor("employee").get("id"));
    assertEquals(secondId, ((Map<?, ?>) catalog.publicStateFor("employee").get("me")).get("selectedEventId"));
  }

  @Test void replaceTargetsTheSelectedCardAndKeepsTheCatalogSize() {
    TournamentCatalogService catalog = catalog();
    String firstId = String.valueOf(catalog.publicStateFor("admin").get("id"));
    assertNull(catalog.createEvent("admin", "研发中心秋季打字赛").error);

    assertNull(catalog.replaceEvent("admin", firstId, "替换后的官方赛事").error);
    Map<String, Object> state = catalog.publicStateFor("admin");
    assertEquals(2, ((List<?>) state.get("events")).size());
    assertEquals("替换后的官方赛事", ((Map<?, ?>) ((List<?>) state.get("events")).get(0)).get("name"));
    assertTrue(catalog.replaceEvent("employee", String.valueOf(state.get("id")), "无权更换赛事").error != null);
  }

  private TournamentCatalogService catalog() {
    TournamentCatalogService catalog = new TournamentCatalogService("W32299");
    catalog.identify("admin", "W32299");
    return catalog;
  }
}
