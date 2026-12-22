import assert from "node:assert/strict";
import { cleanGitUrl } from "../commands/GitUtil";

const fixtures: [string, string][] = [
    ["git@github.com:owner/repo.git", "https://github.com/owner/repo"],
    [
        "git@ssh.bitbucket.org:workspace/repo.git",
        "https://bitbucket.org/workspace/repo",
    ],
    [
        "ssh://git@ssh.github.com:443/owner/repo.git",
        "https://github.com/owner/repo",
    ],
    [
        "ssh://git@altssh.bitbucket.org:443/workspace/repo.git",
        "https://bitbucket.org/workspace/repo",
    ],
    [
        "ssh://git@altssh.bitbucket.org:443/workspace/repo/",
        "https://bitbucket.org/workspace/repo",
    ],
    ["https://github.com/owner/repo.git", "https://github.com/owner/repo"],
    ["https://github.com/owner/repo", "https://github.com/owner/repo"],
    [
        "https://github.com/owner/repo.git-tools",
        "https://github.com/owner/repo.git-tools",
    ],
];

suite("cleanGitUrl", () => {
    for (const [input, expected] of fixtures) {
        test(input, () => {
            assert.equal(cleanGitUrl(input), expected);
        });
    }
});
