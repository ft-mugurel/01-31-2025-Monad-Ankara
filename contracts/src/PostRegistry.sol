// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

contract PostRegistry {
    struct Post {
        string content;
        address author;
        uint256 timestamp;
        uint256 views;
        uint256 flags;
    }

    uint256 public postCount;
    mapping(uint256 => Post) private posts;

    event PostCreated(uint256 indexed postId, address indexed author, string content);
    event PostViewed(uint256 indexed postId, uint256 views);
    event PostFlagged(uint256 indexed postId, uint256 flags);

    function createPost(string calldata content) external returns (uint256 postId) {
        require(bytes(content).length > 0, "CONTENT_EMPTY");

        postId = postCount;
        posts[postId] = Post({
            content: content,
            author: msg.sender,
            timestamp: block.timestamp,
            views: 0,
            flags: 0
        });

        postCount += 1;
        emit PostCreated(postId, msg.sender, content);
    }

    function viewPost(uint256 postId) external returns (Post memory post) {
        require(postId < postCount, "POST_NOT_FOUND");
        posts[postId].views += 1;
        emit PostViewed(postId, posts[postId].views);
        return posts[postId];
    }

    function flagPost(uint256 postId) external returns (uint256 flags) {
        require(postId < postCount, "POST_NOT_FOUND");
        posts[postId].flags += 1;
        emit PostFlagged(postId, posts[postId].flags);
        return posts[postId].flags;
    }

    function getPost(uint256 postId) external view returns (Post memory post) {
        require(postId < postCount, "POST_NOT_FOUND");
        return posts[postId];
    }
}