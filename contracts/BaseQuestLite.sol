// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract BaseQuestLite {
    struct Quest {
        address creator;
        string title;
        uint256 pointsPerComplete;
        bool active;
    }

    address public owner;
    uint256 public questCount;
    uint256 public totalCompletions;
    uint256 public referrerBonus = 10;
    uint256 public userBonus = 5;

    mapping(uint256 => Quest) public quests;
    mapping(address => uint256) public walletCompleteCount;
    mapping(address => uint256) public rewardPoints;
    mapping(uint256 => mapping(address => uint256)) public questCompleteCount;
    mapping(address => address) public referralOf;

    event QuestCreated(uint256 indexed questId, address indexed creator, string title, uint256 pointsPerComplete);
    event QuestCompleted(uint256 indexed questId, address indexed user, uint256 userQuestCount, uint256 pointsAdded);
    event QuestActiveSet(uint256 indexed questId, bool active);
    event ReferralBonusSet(uint256 referrerBonus, uint256 userBonus);
    event ReferralSet(address indexed user, address indexed referrer);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function createQuest(string calldata title, uint256 pointsPerComplete) external returns (uint256 questId) {
        require(bytes(title).length > 0 && pointsPerComplete > 0, "bad quest");
        questId = ++questCount;
        quests[questId] = Quest(msg.sender, title, pointsPerComplete, true);
        emit QuestCreated(questId, msg.sender, title, pointsPerComplete);
    }

    function completeQuest(uint256 questId, address referrer) external {
        Quest storage q = quests[questId];
        require(q.creator != address(0) && q.active, "inactive quest");

        uint256 points = q.pointsPerComplete;
        if (referralOf[msg.sender] == address(0) && referrer != address(0) && referrer != msg.sender) {
            referralOf[msg.sender] = referrer;
            rewardPoints[referrer] += referrerBonus;
            points += userBonus;
            emit ReferralSet(msg.sender, referrer);
        }

        questCompleteCount[questId][msg.sender]++;
        walletCompleteCount[msg.sender]++;
        totalCompletions++;
        rewardPoints[msg.sender] += points;
        emit QuestCompleted(questId, msg.sender, questCompleteCount[questId][msg.sender], points);
    }

    function setQuestActive(uint256 questId, bool active) external onlyOwner {
        require(quests[questId].creator != address(0), "missing quest");
        quests[questId].active = active;
        emit QuestActiveSet(questId, active);
    }

    function setReferralBonus(uint256 _referrerBonus, uint256 _userBonus) external onlyOwner {
        referrerBonus = _referrerBonus;
        userBonus = _userBonus;
        emit ReferralBonusSet(_referrerBonus, _userBonus);
    }

    function getQuest(uint256 questId) external view returns (address creator, string memory title, uint256 pointsPerComplete, bool active) {
        Quest storage q = quests[questId];
        return (q.creator, q.title, q.pointsPerComplete, q.active);
    }
}
