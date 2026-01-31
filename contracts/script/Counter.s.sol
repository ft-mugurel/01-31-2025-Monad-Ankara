// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {Script} from "forge-std/Script.sol";
import {PostRegistry} from "../src/PostRegistry.sol";

contract PostRegistryScript is Script {
    PostRegistry public registry;

    function setUp() public {}

    function run() public {
        vm.startBroadcast();

        registry = new PostRegistry();

        vm.stopBroadcast();
    }
}
