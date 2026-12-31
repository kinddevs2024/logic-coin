import { expect, test, vi } from "vitest";

const state = vi.hoisted(() => ({
  bind: vi.fn(), read: vi.fn(), ack: vi.fn(), send: vi.fn(),
  stop: () => {}, tick: async () => {}
}));
vi.mock("react",()=>({useEffect:(effect:()=>()=>void)=>{state.stop=effect()}}));
vi.mock("react-native",()=>({
  Platform:{OS:"android"},
  NativeModules:{YandexAds:{bindRevenueAccount:state.bind,readRevenue:state.read,ackRevenue:state.ack}},
  AppState:{currentState:"active",addEventListener:(_:string,fn:()=>Promise<void>)=>{
    state.tick=fn;
    return {remove(){}};
  }}
}));
vi.mock("../src/lib/api",()=>({request:state.send}));
import { useRevenueSync } from "../src/lib/revenue-sync";

test("keeps impressions after outage and acknowledges only confirmed rows for the active account",async()=>{
  const account="a".repeat(24);
  state.read.mockResolvedValue(JSON.stringify([JSON.stringify({id:"one"})]));
  state.send.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({received:true});
  useRevenueSync(account,"token");
  try {
    await vi.waitFor(()=>expect(state.send).toHaveBeenCalledTimes(1));
    expect(state.ack).not.toHaveBeenCalled();
    await state.tick();
    await vi.waitFor(()=>expect(state.ack).toHaveBeenCalledWith(account,["one"]));
    expect(JSON.parse(state.send.mock.calls[1]![1].body).account).toBe(account);
  } finally { state.stop(); }
  expect(state.bind).toHaveBeenLastCalledWith("");
});
