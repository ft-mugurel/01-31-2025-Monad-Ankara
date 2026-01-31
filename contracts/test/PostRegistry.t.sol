// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {Test} from "forge-std/Test.sol";
import {PostRegistry} from "../src/PostRegistry.sol";

contract PostRegistryTest is Test {
    PostRegistry public registry;

    function setUp() public {
        registry = new PostRegistry();
    }

    function test_CreatePost() public {
        uint256 postId = registry.createPost("hello");
        PostRegistry.Post memory post = registry.getPost(postId);
        assertEq(post.content, "hello");
        assertEq(post.author, address(this));
        assertEq(post.views, 0);
        assertEq(post.flags, 0);
    }

    function test_ViewPostIncrements() public {
        uint256 postId = registry.createPost("hello");
        registry.viewPost(postId);
        PostRegistry.Post memory post = registry.getPost(postId);
        assertEq(post.views, 1);
    }

    function test_FlagPostIncrements() public {
        uint256 postId = registry.createPost("hello");
        registry.flagPost(postId);
        PostRegistry.Post memory post = registry.getPost(postId);
        assertEq(post.flags, 1);
    }
}