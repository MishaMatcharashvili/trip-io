import assert from "node:assert/strict";
import { test } from "node:test";
import { refiledCategory } from "./refile.ts";

test("a museum named for a castle, fortress or palace is heritage", () => {
  assert.equal(refiledCategory("Rabati Castle", "museum"), "castle");
  assert.equal(
    refiledCategory("Akhaltsikhe Castle Akhaltsikhis Tsikhe", "museum"),
    "castle",
  );
  assert.equal(refiledCategory("Gonio Fortress", "museum"), "fort");
  assert.equal(refiledCategory("Eristavi Fortress-Hall", "museum"), "fort");
  assert.equal(
    refiledCategory("Dadiani Palace Museum", "museum"),
    "historic_site",
  );
  assert.equal(
    refiledCategory("Dadiani Palaces        Dadianebis Sasakhle", "museum"),
    "historic_site",
  );
  assert.equal(
    refiledCategory("Museum-Reserve of the Region Of Guria", "museum"),
    "historic_site",
  );
  assert.equal(
    refiledCategory("Guria Eristavi Residence", "museum"),
    "historic_site",
  );
  assert.equal(
    refiledCategory("Ratianebis Sakhl-Muzeumi (Koshki Da Machubi)", "museum"),
    "historic_site",
  );
});

test("a collection stays a museum", () => {
  for (const name of [
    "Georgian National Museum",
    "Batumi Archaeological Museum",
    "Dimitri Kipiani House-Museum",
    "Erovnuli Sasakhlis Muzeumi",
    "Stalin Museum",
    "Art Palace Tbilisi",
  ]) {
    assert.equal(refiledCategory(name, "museum"), "museum", name);
  }
});

test("only museums are refiled", () => {
  assert.equal(refiledCategory("Castle Bar", "bar"), "bar");
  assert.equal(
    refiledCategory("Fortress Gallery", "art_gallery"),
    "art_gallery",
  );
});

test("a flat or a hotel the source calls a historic site is lodging", () => {
  for (const [name, category] of [
    [
      "Apartments In Old Tbilisi-Апартаменты В Тбилиси-Apartamentebi Tbilisshi",
      "private_lodging",
    ],
    ["Aparthotel and Wine Cellar 1897", "hotel"],
    ["Apart-Hotel David", "hotel"],
    ['Guest House "Skhalta"', "private_lodging"],
    ["Orbi City Hotel", "hotel"],
    ["Sastumro-Apartamenti Crystal Loft 203", "hotel"],
    ["Lisi Room Studio", "private_lodging"],
    ["Apartament Batumi", "private_lodging"],
  ]) {
    assert.equal(refiledCategory(name, "historic_site"), category, name);
  }
});

test("a historic site with a palace's name stays one", () => {
  for (const name of [
    "Dadiani residence",
    "Saguramo Stone Villas  Saguramos Kvis Vilebi",
    "Narikala",
    "Old Tbilisi Bathhouses",
  ]) {
    assert.equal(refiledCategory(name, "historic_site"), "historic_site", name);
  }
});
