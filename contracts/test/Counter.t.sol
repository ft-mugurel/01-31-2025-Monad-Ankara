// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {Test} from "forge-std/Test.sol";
import {PostRegistry} from "../src/PostRegistry.sol";

contract CounterTest is Test {
    PostRegistry public registry;

    function setUp() public {
        registry = new PostRegistry();
    }

    function test_CreatePost() public {
        uint256 postId = registry.createPost("hello");
        PostRegistry.Post memory post = registry.getPost(postId);
        assertEq(post.content, "hello");
    }

    function test_ViewPost() public {
        uint256 postId = registry.createPost("hello");
        registry.viewPost(postId);
        PostRegistry.Post memory post = registry.getPost(postId);
        assertEq(post.views, 1);
    }
}
