import { test } from "node:test";
import assert from "node:assert/strict";
import React, { act } from "react";
import { loadModule, screen } from "./study-screen-host.mjs";

const photo = "https://example.test/profile.png";
const user = {id: "learner", imageUrl: photo, hasImage: true};
const session = {isLoaded: true, isSignedIn: true, userId: user.id};

function readAccount(clerk) {
  const { AuthProvider } = loadModule("../src/auth/AuthProvider.tsx", {
    react: {...React, useMemo: fn => fn()},
    "@/api/deviceWeb": {deviceWeb: {clerk: "fixture"}},
    "expo-secure-store": {},
    "@clerk/clerk-expo": {ClerkProvider: () => null, useUser: () => clerk, useAuth: () => clerk.session},
  });
  const bridge = AuthProvider({ children: null }).props.children;
  return () => bridge.type(bridge.props).props.value;
}

test("only a matching, signed-in Clerk account with its own photo supplies the avatar", () => {
  const clerk = {session, user};
  const account = readAccount(clerk);
  const url = () => account().avatarUrl;
  assert.equal(url(), photo);
  for (const overrides of [{id: "other"}, {hasImage:false}, {imageUrl:"http://example.test/a"}]) {
    clerk.user = {...user, ...overrides};
    assert.equal(url(), undefined);
  }
  clerk.user = user;
  for (const overrides of [{isLoaded:false}, {isSignedIn:false}, {userId:null}]) {
    clerk.session = {...session, ...overrides};
    assert.equal(url(), undefined);
  }
});

test("signed-in identity uses Clerk’s full name, falls back to actual name parts, and never crosses account changes", () => {
  const learner = {...user, fullName:"  Lin Mei  ", firstName:" Mei ", lastName:" Lin ",
    primaryEmailAddress: {emailAddress:"not-a-name@example.test"}};
  const clerk = {session, user:learner};
  const account = readAccount(clerk);
  assert.equal(account().fullName, "Lin Mei");
  assert.equal(account().firstName, "Mei");
  clerk.user = {...learner, fullName:" "};
  assert.equal(account().fullName, "Mei Lin");
  clerk.user = {...learner, fullName:null, lastName:null};
  assert.equal(account().fullName, "Mei");
  clerk.user = {...learner, fullName:null, firstName:null, lastName:null};
  assert.equal(account().fullName, undefined);
  assert.equal(account().email, "not-a-name@example.test");
  clerk.user = learner;
  for (const transition of [{isLoaded:false}, {isSignedIn:false}, {userId:"other"}]) {
    clerk.session = {...session, ...transition};
    const {fullName, firstName, email, avatarUrl} = account();
    assert.deepEqual([fullName, firstName, email, avatarUrl], [undefined, null, null, undefined]);
  }
});

for (const event of ["onLoad", "onError"]) {
  test("Profile keeps identity readable through photo " + event, async t => {
    const ui = await screen(t, "(tabs)/profile", async () => ({}), {
      "expo-router": { useRouter: () => ({}) },
      "@/auth/AuthProvider": {useMandarioAuth: () => ({...session, avatarUrl:photo, firstName:"Mei", getToken: async () => null})},
    });
    const image = () => ui.all("image").find(i => i.testID === "profile-photo");
    assert.equal(image().source.uri, photo);
    assert.equal(image().cachePolicy, "memory");
    await act(async () => image()[event]());
    assert.equal(Boolean(image()), event === "onLoad");
    assert.equal(ui.all("person").length, event === "onError" ? 1 : 0);
    assert.match(ui.text(), /Mei/);
  });
}
